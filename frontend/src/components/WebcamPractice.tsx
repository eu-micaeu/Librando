import { useEffect, useMemo, useRef, useState } from 'react'
import {
  LETTER_SIGN_IDS,
  NUMBER_SIGN_IDS,
  SIGN_LIBRARY,
  type FingerName,
  type LessonDefinition,
} from '../data/curriculum'
import {
  classifySign,
  evaluateTargetSign,
  extractHandFeatures,
  type ClassificationMatch,
  type SignEvaluation,
} from '../lib/librasClassifier'
import { drawHandSkeleton, getHandLandmarker } from '../lib/handTracker'
import { submitLessonCompletion, type ProgressSummary } from '../lib/api'
import { HandGuideDiagram } from './HandGuideDiagram'

type WebcamPracticeProps =
  | {
      mode: 'lesson'
      lesson: LessonDefinition
      onBack: () => void
      onCompleted: (progress: ProgressSummary, completed: boolean) => void
    }
  | {
      mode: 'lab'
      onBack: () => void
    }

type CameraStatus = 'loading-model' | 'requesting-camera' | 'ready' | 'error'

type PracticeStep = {
  signId: string
  word?: string
  letterIndex?: number
}

const HOLD_DURATION_MS = 850

const FINGER_ORDER: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky']

const FINGER_LABELS_PT: Record<FingerName, string> = {
  thumb: 'Polegar',
  index: 'Indicador',
  middle: 'Médio',
  ring: 'Anelar',
  pinky: 'Mínimo',
}

const CURL_LABELS_PT: Record<string, string> = {
  extended: 'Estendido',
  curved: 'Curvado',
  folded: 'Fechado',
}

function buildLessonSteps(lesson: LessonDefinition): PracticeStep[] {
  if (lesson.mode === 'spelling' && lesson.words && lesson.words.length > 0) {
    const steps: PracticeStep[] = []
    for (const word of lesson.words) {
      const letters = word.split('')
      letters.forEach((letter, index) => {
        steps.push({ signId: letter, word, letterIndex: index })
      })
    }
    return steps
  }
  return lesson.signs.map((signId) => ({ signId }))
}

export function WebcamPractice(props: WebcamPracticeProps) {
  const isLesson = props.mode === 'lesson'
  const lesson = isLesson ? props.lesson : null

  const steps = useMemo(() => (lesson ? buildLessonSteps(lesson) : []), [lesson])
  const candidatePool = useMemo(() => {
    if (!lesson) return LETTER_SIGN_IDS
    return lesson.moduleId === 'm2-numeros' ? NUMBER_SIGN_IDS : LETTER_SIGN_IDS
  }, [lesson])

  const [labPoolType, setLabPoolType] = useState<'letters' | 'numbers'>('letters')
  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('loading-model')
  const [cameraError, setCameraError] = useState('')
  const [retryCounter, setRetryCounter] = useState(0)

  const [stepIndex, setStepIndex] = useState(0)
  const [passedSigns, setPassedSigns] = useState<string[]>([])
  const [skippedCount, setSkippedCount] = useState(0)
  const [holdProgress, setHoldProgress] = useState(0)
  const [handDetected, setHandDetected] = useState(false)
  const [evaluation, setEvaluation] = useState<SignEvaluation | null>(null)
  const [labMatches, setLabMatches] = useState<ClassificationMatch[]>([])
  const [labFingerCurls, setLabFingerCurls] = useState<Record<FingerName, string> | null>(null)
  const [celebratingSign, setCelebratingSign] = useState<string | null>(null)

  const [summaryState, setSummaryState] = useState<{
    done: boolean
    completed: boolean
    saving: boolean
    saveError: string
    accuracy: number
    durationSec: number
  }>({
    done: false,
    completed: false,
    saving: false,
    saveError: '',
    accuracy: 0,
    durationSec: 0,
  })

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const startedAtRef = useRef<number>(Date.now())
  const holdStartRef = useRef<number | null>(null)
  const stepIndexRef = useRef(stepIndex)
  const passedSignsRef = useRef<string[]>(passedSigns)
  const skippedCountRef = useRef(skippedCount)
  const labPoolRef = useRef(labPoolType)
  const summaryDoneRef = useRef(false)
  const celebratingRef = useRef(false)
  const celebrateTimeoutRef = useRef<number | null>(null)
  const advanceStepRef = useRef<(passedSignId: string | null) => void>(() => {})

  stepIndexRef.current = stepIndex
  passedSignsRef.current = passedSigns
  skippedCountRef.current = skippedCount
  labPoolRef.current = labPoolType
  summaryDoneRef.current = summaryState.done

  const currentStep = isLesson ? steps[stepIndex] : null
  const currentSign = currentStep ? SIGN_LIBRARY[currentStep.signId] : null

  async function finalizeLesson(finalPassed: string[], finalSkipped: number) {
    if (!lesson || !isLesson) return
    const total = steps.length
    const passedTotal = Math.max(0, total - finalSkipped)
    const accuracy = total > 0 ? Math.round((passedTotal / total) * 100) : 100
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
    const uniquePassed = Array.from(new Set(finalPassed))
    const optimisticCompleted = accuracy >= 60 && uniquePassed.length > 0

    setSummaryState({
      done: true,
      completed: optimisticCompleted,
      saving: true,
      saveError: '',
      accuracy,
      durationSec,
    })

    try {
      const result = await submitLessonCompletion(lesson.id, {
        accuracy,
        durationSec,
        signsPassed: uniquePassed,
      })
      setSummaryState({
        done: true,
        completed: result.completed,
        saving: false,
        saveError: '',
        accuracy,
        durationSec,
      })
      props.onCompleted(result.progress, result.completed)
    } catch (error) {
      setSummaryState({
        done: true,
        completed: optimisticCompleted,
        saving: false,
        saveError: error instanceof Error ? error.message : 'Erro ao salvar progresso.',
        accuracy,
        durationSec,
      })
    }
  }

  function advanceStep(passedSignId: string | null) {
    if (celebrateTimeoutRef.current !== null) {
      window.clearTimeout(celebrateTimeoutRef.current)
      celebrateTimeoutRef.current = null
    }
    celebratingRef.current = false
    setCelebratingSign(null)
    holdStartRef.current = null
    setHoldProgress(0)

    const currentIdx = stepIndexRef.current
    const nextPassed = passedSignId ? [...passedSignsRef.current, passedSignId] : passedSignsRef.current
    const nextSkipped = passedSignId ? skippedCountRef.current : skippedCountRef.current + 1

    passedSignsRef.current = nextPassed
    skippedCountRef.current = nextSkipped

    if (passedSignId) {
      setPassedSigns(nextPassed)
    } else {
      setSkippedCount(nextSkipped)
    }

    if (currentIdx + 1 >= steps.length) {
      void finalizeLesson(nextPassed, nextSkipped)
    } else {
      const nextIdx = currentIdx + 1
      stepIndexRef.current = nextIdx
      setStepIndex(nextIdx)
    }
  }

  advanceStepRef.current = advanceStep

  function restartLesson() {
    if (celebrateTimeoutRef.current !== null) {
      window.clearTimeout(celebrateTimeoutRef.current)
      celebrateTimeoutRef.current = null
    }
    startedAtRef.current = Date.now()
    holdStartRef.current = null
    celebratingRef.current = false
    stepIndexRef.current = 0
    passedSignsRef.current = []
    skippedCountRef.current = 0
    setStepIndex(0)
    setPassedSigns([])
    setSkippedCount(0)
    setHoldProgress(0)
    setEvaluation(null)
    setCelebratingSign(null)
    setSummaryState({
      done: false,
      completed: false,
      saving: false,
      saveError: '',
      accuracy: 0,
      durationSec: 0,
    })
  }

  useEffect(() => {
    if (summaryState.done) return

    let active = true
    let stream: MediaStream | null = null
    let rafId = 0
    let lastVideoTime = -1
    let lastUiUpdate = 0

    async function startVisionPipeline() {
      setCameraStatus('loading-model')
      setCameraError('')

      try {
        const landmarker = await getHandLandmarker()
        if (!active) return

        setCameraStatus('requesting-camera')
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Seu navegador não suporta acesso à webcam (getUserMedia).')
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        })
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        const video = videoRef.current
        if (!video) return
        video.srcObject = stream
        await video.play()
        if (!active) return

        setCameraStatus('ready')

        const renderFrame = () => {
          if (!active) return
          const currentVideo = videoRef.current
          const canvas = canvasRef.current

          if (currentVideo && canvas && currentVideo.readyState >= 2 && !summaryDoneRef.current) {
            if (canvas.width !== currentVideo.videoWidth || canvas.height !== currentVideo.videoHeight) {
              canvas.width = currentVideo.videoWidth || 640
              canvas.height = currentVideo.videoHeight || 480
            }

            if (currentVideo.currentTime !== lastVideoTime) {
              lastVideoTime = currentVideo.currentTime
              const now = performance.now()
              const detection = landmarker.detectForVideo(currentVideo, now)
              const landmarks = detection.landmarks?.[0] ?? null

              if (!landmarks) {
                drawHandSkeleton(canvas, null)
                holdStartRef.current = null
                if (now - lastUiUpdate > 120) {
                  lastUiUpdate = now
                  setHandDetected(false)
                  setHoldProgress(0)
                  setEvaluation(null)
                  setLabMatches([])
                  setLabFingerCurls(null)
                }
              } else if (isLesson && steps[stepIndexRef.current]) {
                const targetId = steps[stepIndexRef.current].signId
                const result = evaluateTargetSign(landmarks, targetId, candidatePool)
                drawHandSkeleton(canvas, landmarks, result.fingerStatus, result.matched)

                if (result.matched && !celebratingRef.current) {
                  if (holdStartRef.current === null) {
                    holdStartRef.current = now
                  }
                  const elapsed = now - holdStartRef.current
                  const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100))

                  if (elapsed >= HOLD_DURATION_MS) {
                    celebratingRef.current = true
                    setCelebratingSign(targetId)
                    setHoldProgress(100)
                    celebrateTimeoutRef.current = window.setTimeout(() => {
                      celebrateTimeoutRef.current = null
                      if (!active) return
                      celebratingRef.current = false
                      setCelebratingSign(null)
                      advanceStepRef.current(targetId)
                    }, 520)
                  } else if (now - lastUiUpdate > 65) {
                    lastUiUpdate = now
                    setHandDetected(true)
                    setEvaluation(result)
                    setHoldProgress(pct)
                  }
                } else {
                  holdStartRef.current = null
                  if (now - lastUiUpdate > 90) {
                    lastUiUpdate = now
                    setHandDetected(true)
                    setEvaluation(result)
                    setHoldProgress(0)
                  }
                }
              } else {
                // Free Lab mode
                const pool = labPoolRef.current === 'numbers' ? NUMBER_SIGN_IDS : LETTER_SIGN_IDS
                const matches = classifySign(landmarks, pool).slice(0, 3)
                const features = extractHandFeatures(landmarks)
                const bestMatched = matches[0] && matches[0].score >= 78
                drawHandSkeleton(canvas, landmarks, undefined, bestMatched)

                if (now - lastUiUpdate > 160) {
                  lastUiUpdate = now
                  setHandDetected(true)
                  setLabMatches(matches)
                  setLabFingerCurls(features.curls)
                }
              }
            }
          }

          rafId = window.requestAnimationFrame(renderFrame)
        }

        rafId = window.requestAnimationFrame(renderFrame)
      } catch (error) {
        if (!active) return
        setCameraStatus('error')
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          setCameraError('Permissão de câmera negada. Libere a webcam nas configurações do navegador e tente novamente.')
        } else if (error instanceof DOMException && error.name === 'NotFoundError') {
          setCameraError('Nenhuma webcam foi encontrada neste dispositivo.')
        } else {
          setCameraError(
            error instanceof Error ? error.message : 'Não foi possível iniciar o modelo de visão computacional.',
          )
        }
      }
    }

    void startVisionPipeline()

    return () => {
      active = false
      if (celebrateTimeoutRef.current !== null) {
        window.clearTimeout(celebrateTimeoutRef.current)
        celebrateTimeoutRef.current = null
      }
      if (rafId) window.cancelAnimationFrame(rafId)
      if (stream) {
        stream.getTracks().forEach((track) => track.stop())
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryCounter, isLesson, lesson?.id, summaryState.done])

  const progressPercent = isLesson && steps.length > 0 ? Math.round((stepIndex / steps.length) * 100) : 0

  if (isLesson && summaryState.done && lesson) {
    return (
      <section className="practice-summary">
        <p className={`eyebrow ${summaryState.completed ? '' : 'summary-eyebrow-incomplete'}`}>
          {summaryState.completed ? 'Lição concluída' : 'Lição não concluída'}
        </p>
        <h2>{lesson.title}</h2>
        <p className="summary-lead">
          {summaryState.completed
            ? 'Excelente sessão! Esta atividade foi registrada como feita na sua trilha.'
            : 'Valide pelo menos 60% dos sinais na webcam para que a lição conte como feita. Você pode refazer a atividade agora mesmo.'}
        </p>

        <div className="summary-metrics">
          <article>
            <span>PRECISÃO</span>
            <strong>{summaryState.accuracy}%</strong>
          </article>
          <article>
            <span>TEMPO</span>
            <strong>{summaryState.durationSec}s</strong>
          </article>
          <article>
            <span>SINAIS VALIDADOS</span>
            <strong>
              {steps.length - skippedCount}/{steps.length}
            </strong>
          </article>
        </div>

        {summaryState.saving && <p className="summary-status">Salvando seu progresso no banco...</p>}
        {summaryState.saveError && <p className="form-message">{summaryState.saveError}</p>}

        <div className="summary-actions">
          {summaryState.completed ? (
            <>
              <button className="primary-button" type="button" onClick={props.onBack}>
                Voltar para a trilha
              </button>
              <button className="ghost-button" type="button" onClick={restartLesson}>
                Refazer atividade
              </button>
            </>
          ) : (
            <>
              <button className="primary-button" type="button" onClick={restartLesson}>
                Refazer atividade
              </button>
              <button className="ghost-button" type="button" onClick={props.onBack}>
                Voltar para a trilha
              </button>
            </>
          )}
        </div>
      </section>
    )
  }

  return (
    <section className="practice-workspace">
      <div className="practice-topbar">
        <div className="practice-topbar-actions">
          <button className="ghost-button" type="button" onClick={props.onBack}>
            ← Voltar à trilha
          </button>
          {isLesson && (stepIndex > 0 || skippedCount > 0) && (
            <button className="ghost-button" type="button" onClick={restartLesson}>
              Refazer
            </button>
          )}
        </div>

        <div className="practice-heading">
          <span className="eyebrow">
            {isLesson && lesson ? 'Prática guiada na webcam' : 'Laboratório livre • MediaPipe 21 landmarks'}
          </span>
          <h2>{isLesson && lesson ? lesson.title : 'Detector ao Vivo de Libras'}</h2>
        </div>

        {isLesson && (
          <div className="lesson-progress-pill" aria-label="Progresso na lição">
            <span>
              {Math.min(stepIndex + 1, steps.length)} / {steps.length}
            </span>
            <div className="mini-progress-track">
              <div className="mini-progress-fill" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>
        )}
      </div>

      <div className="practice-grid">
        {/* Left: Webcam + MediaPipe Skeleton Canvas */}
        <div className="camera-stage-card">
          <div className="camera-viewport">
            <video ref={videoRef} className="camera-video" playsInline muted />
            <canvas ref={canvasRef} className="camera-overlay" />

            {cameraStatus !== 'ready' && (
              <div className="camera-state-overlay">
                {cameraStatus === 'loading-model' && (
                  <>
                    <span className="pulse-dot" />
                    <strong>Carregando MediaPipe HandLandmarker...</strong>
                    <p>Baixando o modelo pré-treinado oficial do Google (execução 100% local no navegador).</p>
                  </>
                )}
                {cameraStatus === 'requesting-camera' && (
                  <>
                    <span className="pulse-dot" />
                    <strong>Solicitando acesso à webcam...</strong>
                    <p>Autorize a câmera para rastrear os 21 pontos da sua mão em tempo real.</p>
                  </>
                )}
                {cameraStatus === 'error' && (
                  <>
                    <strong>Não foi possível iniciar a webcam</strong>
                    <p>{cameraError}</p>
                    <button
                      className="primary-button"
                      type="button"
                      onClick={() => setRetryCounter((count) => count + 1)}
                    >
                      Tentar novamente
                    </button>
                  </>
                )}
              </div>
            )}

            {celebratingSign && (
              <div className="celebrate-banner" role="status">
                <span>✓ Sinal {celebratingSign} validado!</span>
              </div>
            )}

            {cameraStatus === 'ready' && (
              <div className="camera-hud">
                <span className={`hud-badge ${handDetected ? 'hud-badge-ok' : ''}`}>
                  {handDetected ? 'Mão detectada (21 pontos)' : 'Mostre uma mão à câmera'}
                </span>
                {isLesson && (
                  <span className="hud-score">
                    Compatibilidade: {handDetected && evaluation ? `${evaluation.score}%` : '—'}
                  </span>
                )}
              </div>
            )}
          </div>

          {isLesson && (
            <div className="hold-meter">
              <div className="hold-meter-header">
                <span>
                  {holdProgress > 0
                    ? 'Segure o sinal firme para confirmar...'
                    : evaluation?.feedback ?? 'Posicione sua mão bem iluminada no centro do quadro.'}
                </span>
                <strong>{holdProgress}%</strong>
              </div>
              <div className="hold-bar-track">
                <div className="hold-bar-fill" style={{ width: `${holdProgress}%` }} />
              </div>
            </div>
          )}
        </div>

        {/* Right: Target Sign Coach OR Free Lab Telemetry */}
        <aside className="coach-panel">
          {isLesson && currentStep && currentSign ? (
            <>
              {currentStep.word && (
                <div className="spelling-strip" aria-label="Palavra atual para soletrar">
                  <span className="eyebrow">Soletrando palavra</span>
                  <div className="spelling-letters">
                    {currentStep.word.split('').map((char, idx) => {
                      const state =
                        idx < (currentStep.letterIndex ?? 0)
                          ? 'done'
                          : idx === currentStep.letterIndex
                            ? 'current'
                            : 'pending'
                      return (
                        <span key={`${currentStep.word}-${idx}`} className={`spelling-letter spelling-${state}`}>
                          {char}
                        </span>
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="target-header">
                <div>
                  <span className="eyebrow">Faça este sinal</span>
                  <div className="target-badge">{currentSign.label}</div>
                </div>
                <div className="target-meta">
                  <p className="target-howto">{currentSign.howTo}</p>
                  <p className="target-tip">
                    <strong>Dica:</strong> {currentSign.tip}
                  </p>
                </div>
              </div>

              <HandGuideDiagram
                sign={currentSign}
                liveFingerStatus={handDetected && evaluation ? evaluation.fingerStatus : null}
              />

              <div className="coach-footer">
                <p className="detected-hint">
                  {evaluation?.detectedId && evaluation.detectedId !== currentSign.id ? (
                    <>
                      Parece próximo de <strong>{evaluation.detectedId}</strong> ({evaluation.detectedConfidence}%)
                    </>
                  ) : (
                    'Ajuste os dedos destacados em laranja.'
                  )}
                </p>
                <button className="ghost-button" type="button" onClick={() => advanceStep(null)}>
                  Pular este sinal
                </button>
              </div>
            </>
          ) : (
            <div className="lab-panel">
              <span className="eyebrow">Modo livre</span>
              <h3>Classificação em tempo real</h3>
              <p className="lab-intro">
                Teste qualquer configuração de mão dos Módulos 1 e 2 e veja a leitura dos 21 landmarks do MediaPipe.
              </p>

              <div className="lab-toggle" role="tablist" aria-label="Conjunto de sinais">
                <button
                  type="button"
                  className={labPoolType === 'letters' ? 'active' : ''}
                  onClick={() => setLabPoolType('letters')}
                >
                  Alfabeto Estático
                </button>
                <button
                  type="button"
                  className={labPoolType === 'numbers' ? 'active' : ''}
                  onClick={() => setLabPoolType('numbers')}
                >
                  Números (0–9)
                </button>
              </div>

              <div className="lab-readout">
                <div className="lab-readout-top">
                  <div>
                    <span className="eyebrow">Sinal identificado</span>
                    <div className="lab-big-letter">
                      {labMatches[0] && labMatches[0].score >= 65 ? labMatches[0].signId : '—'}
                    </div>
                  </div>
                  <div className="lab-thumb-frame">
                    {labMatches[0] && labMatches[0].score >= 65 && SIGN_LIBRARY[labMatches[0].signId] ? (
                      <img
                        src={`/signs/${labMatches[0].signId}.png`}
                        alt={`Referência em Libras para ${labMatches[0].signId}`}
                        className="lab-thumb-img"
                        width={84}
                        height={84}
                      />
                    ) : (
                      <span className="lab-thumb-placeholder">Libras</span>
                    )}
                  </div>
                </div>
                <p className="lab-sign-note">
                  {labMatches[0] && labMatches[0].score >= 65 && SIGN_LIBRARY[labMatches[0].signId]
                    ? SIGN_LIBRARY[labMatches[0].signId].howTo
                    : 'Mostre uma mão centralizada à câmera para ver a imagem e a descrição do sinal.'}
                </p>
              </div>

              <div className="lab-candidates">
                <span className="eyebrow">Top 3 candidatos</span>
                {[0, 1, 2].map((slot) => {
                  const match = labMatches[slot]
                  return (
                    <div key={`candidate-slot-${slot}`} className="candidate-row">
                      <strong>{match ? match.signId : '—'}</strong>
                      <div className="candidate-bar">
                        <div className="candidate-bar-fill" style={{ width: `${match ? match.score : 0}%` }} />
                      </div>
                      <span>{match ? `${match.score}%` : '0%'}</span>
                    </div>
                  )
                })}
              </div>

              <div className="lab-telemetry">
                <span className="eyebrow">Estado dos dedos (landmarks)</span>
                <div className="finger-checklist">
                  {FINGER_ORDER.map((finger) => (
                    <div key={finger} className="finger-chip">
                      <span className="finger-chip-name">{FINGER_LABELS_PT[finger]}</span>
                      <span className="finger-chip-state">
                        {labFingerCurls ? CURL_LABELS_PT[labFingerCurls[finger]] ?? labFingerCurls[finger] : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </section>
  )
}
