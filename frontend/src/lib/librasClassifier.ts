import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { FingerName, HandDirection } from '../data/curriculum'

export type FingerCurl = 'extended' | 'curved' | 'folded'

export type HandFeatures = {
  palmSize: number
  direction: HandDirection
  palmVector: { x: number; y: number }
  curls: Record<FingerName, FingerCurl>
  angles: Record<FingerName, number>
  thumbExtended: boolean
  thumbSideOfIndex: boolean
  thumbAcrossPalm: boolean
  thumbTuckedUnderIndex: boolean
  thumbPointsUp: boolean
  thumbPointsDown: boolean
  thumbIndexTipDist: number
  thumbMiddleTipDist: number
  thumbRingTipDist: number
  indexMiddleTipDist: number
  indexMiddleCrossed: boolean
  fingersSpread: boolean
}

export type SignEvaluation = {
  targetId: string
  score: number
  matched: boolean
  detectedId: string | null
  detectedConfidence: number
  fingerStatus: Record<FingerName, 'ok' | 'adjust'>
  feedback: string
}

export type ClassificationMatch = {
  signId: string
  score: number
}

const MATCH_THRESHOLD = 78

function dist3D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = (a.z ?? 0) - (b.z ?? 0)
  return Math.hypot(dx, dy, dz)
}

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function jointAngleDeg(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): number {
  const v1x = a.x - b.x
  const v1y = a.y - b.y
  const v1z = (a.z ?? 0) - (b.z ?? 0)
  const v2x = c.x - b.x
  const v2y = c.y - b.y
  const v2z = (c.z ?? 0) - (b.z ?? 0)

  const mag1 = Math.hypot(v1x, v1y, v1z)
  const mag2 = Math.hypot(v2x, v2y, v2z)
  if (mag1 === 0 || mag2 === 0) return 180

  const dot = (v1x * v2x + v1y * v2y + v1z * v2z) / (mag1 * mag2)
  const clamped = Math.max(-1, Math.min(1, dot))
  return (Math.acos(clamped) * 180) / Math.PI
}

function classifyFingerCurl(
  lm: NormalizedLandmark[],
  mcpIdx: number,
  pipIdx: number,
  dipIdx: number,
  tipIdx: number,
): { curl: FingerCurl; angle: number } {
  const wrist = lm[0]
  const mcp = lm[mcpIdx]
  const pip = lm[pipIdx]
  const dip = lm[dipIdx]
  const tip = lm[tipIdx]

  const pipAngle = jointAngleDeg(mcp, pip, dip)
  const dipAngle = jointAngleDeg(pip, dip, tip)
  const avgAngle = (pipAngle + dipAngle) / 2

  const wristToTip = dist3D(wrist, tip)
  const wristToPip = dist3D(wrist, pip)
  const wristToMcp = Math.max(dist3D(wrist, mcp), 1e-4)
  const reachRatio = wristToTip / wristToMcp

  if (pipAngle >= 150 && avgAngle >= 152 && wristToTip > wristToPip * 1.08 && reachRatio > 1.48) {
    return { curl: 'extended', angle: avgAngle }
  }

  if (pipAngle <= 108 || reachRatio < 1.18 || wristToTip < wristToPip * 0.96) {
    return { curl: 'folded', angle: avgAngle }
  }

  return { curl: 'curved', angle: avgAngle }
}

export function extractHandFeatures(lm: NormalizedLandmark[]): HandFeatures {
  const wrist = lm[0]
  const indexMcp = lm[5]
  const middleMcp = lm[9]
  const ringMcp = lm[13]
  const pinkyMcp = lm[17]

  const palmSize = Math.max(dist3D(wrist, middleMcp), 1e-4)
  const palmDx = middleMcp.x - wrist.x
  const palmDy = middleMcp.y - wrist.y
  const palm2D = Math.max(Math.hypot(palmDx, palmDy), 1e-4)
  const normDx = palmDx / palm2D
  const normDy = palmDy / palm2D

  let direction: HandDirection = 'side'
  if (normDy < -0.52) {
    direction = 'up'
  } else if (normDy > 0.48) {
    direction = 'down'
  }

  const indexState = classifyFingerCurl(lm, 5, 6, 7, 8)
  const middleState = classifyFingerCurl(lm, 9, 10, 11, 12)
  const ringState = classifyFingerCurl(lm, 13, 14, 15, 16)
  const pinkyState = classifyFingerCurl(lm, 17, 18, 19, 20)

  const thumbMcpAngle = jointAngleDeg(lm[1], lm[2], lm[3])
  const thumbIpAngle = jointAngleDeg(lm[2], lm[3], lm[4])
  const thumbAngle = (thumbMcpAngle + thumbIpAngle) / 2

  const thumbTip = lm[4]
  const thumbMcp = lm[2]
  const thumbToIndexMcp = dist3D(thumbTip, indexMcp) / palmSize
  const thumbToMiddleMcp = dist3D(thumbTip, middleMcp) / palmSize
  const thumbToRingMcp = dist3D(thumbTip, ringMcp) / palmSize
  const thumbToPinkyMcp = dist3D(thumbTip, pinkyMcp) / palmSize
  const thumbToIndexPip = dist3D(thumbTip, lm[6]) / palmSize
  const thumbToMiddlePip = dist3D(thumbTip, lm[10]) / palmSize
  const thumbToRingPip = dist3D(thumbTip, lm[14]) / palmSize

  const thumbExtended = thumbAngle >= 145 && thumbToPinkyMcp > 0.95 && thumbToRingMcp > 0.72
  const thumbAcrossPalm =
    !thumbExtended &&
    (thumbToRingMcp < 0.78 || thumbToMiddlePip < 0.56 || thumbToRingPip < 0.58 || thumbToMiddleMcp < 0.65)
  const thumbSideOfIndex = thumbToIndexPip < 0.62 && thumbToRingPip > 0.62 && thumbToPinkyMcp > 0.85
  const thumbTuckedUnderIndex =
    thumbToMiddlePip < 0.55 && thumbToIndexPip < 0.58 && dist3D(thumbTip, lm[5]) / palmSize < 0.58

  let thumbCurl: FingerCurl = 'curved'
  if (thumbExtended) {
    thumbCurl = 'extended'
  } else if (thumbAcrossPalm) {
    thumbCurl = 'folded'
  }

  const thumbDy = thumbTip.y - thumbMcp.y
  const thumbSpan = Math.max(dist2D(thumbTip, thumbMcp), 1e-4)
  const thumbPointsUp = thumbDy / thumbSpan < -0.42 && thumbToIndexMcp > 0.32
  const thumbPointsDown = thumbDy / thumbSpan > 0.42 && thumbToIndexMcp > 0.32

  const thumbIndexTipDist = dist3D(thumbTip, lm[8]) / palmSize
  const thumbMiddleTipDist = dist3D(thumbTip, lm[12]) / palmSize
  const thumbRingTipDist = dist3D(thumbTip, lm[16]) / palmSize
  const indexMiddleTipDist = dist2D(lm[8], lm[12]) / Math.max(dist2D(wrist, middleMcp), 1e-4)

  // Detect whether index and middle fingertips cross relative to their MCP order on the X axis
  const mcpOrder = indexMcp.x - middleMcp.x
  const tipOrder = lm[8].x - lm[12].x
  const indexMiddleCrossed =
    indexState.curl === 'extended' &&
    middleState.curl === 'extended' &&
    ((mcpOrder * tipOrder <= 0 && Math.abs(mcpOrder) > 0.01) || indexMiddleTipDist < 0.22)

  const fingersSpread = indexMiddleTipDist > 0.38

  return {
    palmSize,
    direction,
    palmVector: { x: normDx, y: normDy },
    curls: {
      thumb: thumbCurl,
      index: indexState.curl,
      middle: middleState.curl,
      ring: ringState.curl,
      pinky: pinkyState.curl,
    },
    angles: {
      thumb: thumbAngle,
      index: indexState.angle,
      middle: middleState.angle,
      ring: ringState.angle,
      pinky: pinkyState.angle,
    },
    thumbExtended,
    thumbSideOfIndex,
    thumbAcrossPalm,
    thumbTuckedUnderIndex,
    thumbPointsUp,
    thumbPointsDown,
    thumbIndexTipDist,
    thumbMiddleTipDist,
    thumbRingTipDist,
    indexMiddleTipDist,
    indexMiddleCrossed,
    fingersSpread,
  }
}

type RuleCheck = {
  weight: number
  passed: boolean
  partial?: number
  finger?: FingerName
  hint: string
}

function scoreChecks(
  targetId: string,
  checks: RuleCheck[],
): { score: number; fingerStatus: Record<FingerName, 'ok' | 'adjust'>; feedback: string } {
  let totalWeight = 0
  let earned = 0
  const fingerStatus: Record<FingerName, 'ok' | 'adjust'> = {
    thumb: 'ok',
    index: 'ok',
    middle: 'ok',
    ring: 'ok',
    pinky: 'ok',
  }

  let strongestFailureWeight = -1
  let feedback = `Ótima postura para o sinal ${targetId}! Segure firme.`

  for (const check of checks) {
    totalWeight += check.weight
    const ratio = check.passed ? 1 : Math.max(0, Math.min(0.85, check.partial ?? 0))
    earned += check.weight * ratio
    if (!check.passed) {
      if (check.finger) {
        fingerStatus[check.finger] = 'adjust'
      }
      if (check.weight > strongestFailureWeight) {
        strongestFailureWeight = check.weight
        feedback = check.hint
      }
    }
  }

  const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0
  if (score >= MATCH_THRESHOLD) {
    feedback = `Sinal ${targetId} reconhecido! Mantenha a mão estável.`
  }

  return { score, fingerStatus, feedback }
}

function isFolded(curl: FingerCurl): boolean {
  return curl === 'folded'
}

function isNotExtended(curl: FingerCurl): boolean {
  return curl !== 'extended'
}

function isCurvedOrFolded(curl: FingerCurl): boolean {
  return curl === 'curved' || curl === 'folded'
}

function getChecksForSign(signId: string, f: HandFeatures): RuleCheck[] {
  switch (signId) {
    case 'A':
      return [
        { weight: 20, passed: f.direction === 'up', hint: 'Mantenha a mão na vertical apontando para cima.' },
        { weight: 16, passed: isFolded(f.curls.index), partial: f.curls.index === 'curved' ? 0.35 : 0, finger: 'index', hint: 'Feche totalmente o indicador na palma.' },
        { weight: 16, passed: isFolded(f.curls.middle), partial: f.curls.middle === 'curved' ? 0.35 : 0, finger: 'middle', hint: 'Feche totalmente o dedo médio na palma.' },
        { weight: 15, passed: isFolded(f.curls.ring), partial: f.curls.ring === 'curved' ? 0.35 : 0, finger: 'ring', hint: 'Feche o dedo anelar na palma.' },
        { weight: 15, passed: isFolded(f.curls.pinky), partial: f.curls.pinky === 'curved' ? 0.35 : 0, finger: 'pinky', hint: 'Feche o dedo mínimo na palma.' },
        { weight: 28, passed: (f.thumbSideOfIndex || f.thumbPointsUp) && !f.thumbAcrossPalm, partial: f.thumbPointsUp ? 0.5 : 0, finger: 'thumb', hint: 'Deixe o polegar reto encostado na lateral do indicador (não na frente).' },
      ]

    case 'E':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Mantenha a palma voltada para a câmera na vertical.' },
        { weight: 18, passed: f.curls.index === 'curved' || (isFolded(f.curls.index) && f.angles.index > 88), partial: isFolded(f.curls.index) ? 0.55 : 0, finger: 'index', hint: 'Curve o indicador em garra sem fechar completamente em punho.' },
        { weight: 18, passed: f.curls.middle === 'curved' || (isFolded(f.curls.middle) && f.angles.middle > 88), partial: isFolded(f.curls.middle) ? 0.55 : 0, finger: 'middle', hint: 'Curve o dedo médio acompanhando o indicador.' },
        { weight: 16, passed: f.curls.ring === 'curved' || (isFolded(f.curls.ring) && f.angles.ring > 88), partial: isFolded(f.curls.ring) ? 0.55 : 0, finger: 'ring', hint: 'Curve o dedo anelar voltado para a frente.' },
        { weight: 15, passed: f.curls.pinky === 'curved' || (isFolded(f.curls.pinky) && f.angles.pinky > 88), partial: isFolded(f.curls.pinky) ? 0.55 : 0, finger: 'pinky', hint: 'Curve o dedo mínimo acompanhando os demais.' },
        { weight: 25, passed: !f.thumbExtended && f.thumbIndexTipDist > 0.24 && f.thumbIndexTipDist < 0.95, partial: !f.thumbExtended ? 0.5 : 0, finger: 'thumb', hint: 'Dobre o polegar por baixo das pontas dos dedos curvados.' },
      ]

    case 'I':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Mantenha a mão na vertical apontando para cima.' },
        { weight: 30, passed: f.curls.pinky === 'extended', partial: f.curls.pinky === 'curved' ? 0.4 : 0, finger: 'pinky', hint: 'Estique totalmente o dedo mínimo para cima.' },
        { weight: 16, passed: isFolded(f.curls.index), finger: 'index', hint: 'Feche o dedo indicador na palma.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio na palma.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar na palma.' },
        { weight: 20, passed: !f.thumbExtended, finger: 'thumb', hint: 'Recolha o polegar na frente dos dedos (aberto forma Y).' },
      ]

    case 'O':
    case '0':
      return [
        { weight: 15, passed: f.direction === 'up' || f.direction === 'side', hint: 'Mostre a mão de frente ou levemente de perfil para a câmera.' },
        { weight: 34, passed: f.thumbIndexTipDist < 0.42, partial: f.thumbIndexTipDist < 0.58 ? 0.45 : 0, finger: 'thumb', hint: 'Encoste a ponta do polegar na ponta do indicador formando um círculo fechado.' },
        { weight: 16, passed: isCurvedOrFolded(f.curls.index), finger: 'index', hint: 'Curve o indicador para fechar o círculo.' },
        { weight: 15, passed: isCurvedOrFolded(f.curls.middle), finger: 'middle', hint: 'Curve o dedo médio acompanhando o círculo.' },
        { weight: 12, passed: isCurvedOrFolded(f.curls.ring), finger: 'ring', hint: 'Curve o dedo anelar junto aos outros dedos.' },
        { weight: 12, passed: isCurvedOrFolded(f.curls.pinky), finger: 'pinky', hint: 'Curve o dedo mínimo completando o círculo.' },
      ]

    case 'U':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte indicador e médio para cima.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique totalmente o indicador para cima.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique totalmente o dedo médio para cima.' },
        { weight: 26, passed: f.indexMiddleTipDist < 0.34 && !f.indexMiddleCrossed, partial: f.indexMiddleTipDist < 0.42 ? 0.45 : 0, finger: 'middle', hint: 'Junte bem o indicador e o médio — separados formam o V.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Dobre o dedo anelar na palma.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo na palma.' },
        { weight: 14, passed: !f.thumbExtended, finger: 'thumb', hint: 'Dobre o polegar sobre o dedo anelar.' },
      ]

    case 'B':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Deixe a mão reta apontando para cima.' },
        { weight: 18, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador para cima.' },
        { weight: 18, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 18, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar para cima.' },
        { weight: 18, passed: f.curls.pinky === 'extended', finger: 'pinky', hint: 'Estique o dedo mínimo para cima.' },
        { weight: 26, passed: f.thumbAcrossPalm || !f.thumbExtended, partial: f.curls.thumb === 'curved' ? 0.5 : 0, finger: 'thumb', hint: 'Dobre o polegar atravessando a palma (aberto vira 5).' },
        { weight: 14, passed: f.indexMiddleTipDist < 0.38, partial: 0.4, finger: 'middle', hint: 'Mantenha os quatro dedos unidos.' },
      ]

    case 'C':
      return [
        { weight: 14, passed: f.direction === 'up' || f.direction === 'side', hint: 'Posicione a mão levemente de perfil para mostrar o arco do C.' },
        { weight: 32, passed: f.thumbIndexTipDist >= 0.42 && f.thumbIndexTipDist <= 1.25, partial: f.thumbIndexTipDist > 0.32 ? 0.4 : 0, finger: 'thumb', hint: 'Abra um arco entre polegar e indicador (fechado demais forma O).' },
        { weight: 18, passed: f.curls.index === 'curved', partial: f.curls.index === 'extended' ? 0.3 : 0, finger: 'index', hint: 'Curve suavemente o dedo indicador em formato de C.' },
        { weight: 18, passed: f.curls.middle === 'curved', partial: f.curls.middle === 'extended' ? 0.3 : 0, finger: 'middle', hint: 'Curve o dedo médio acompanhando o arco.' },
        { weight: 14, passed: isCurvedOrFolded(f.curls.ring), finger: 'ring', hint: 'Curve o dedo anelar junto aos outros.' },
        { weight: 14, passed: isCurvedOrFolded(f.curls.pinky), finger: 'pinky', hint: 'Curve o dedo mínimo completando o C.' },
      ]

    case 'D':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte o indicador reto para cima.' },
        { weight: 28, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique apenas o dedo indicador para cima.' },
        { weight: 24, passed: f.thumbMiddleTipDist < 0.55 || isCurvedOrFolded(f.curls.middle), finger: 'middle', hint: 'Encoste o dedo médio na ponta do polegar.' },
        { weight: 14, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Dobre o dedo anelar junto ao polegar.' },
        { weight: 14, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo junto aos demais.' },
        { weight: 18, passed: !f.thumbExtended, finger: 'thumb', hint: 'Aproxime o polegar do dedo médio (não abra como no L).' },
      ]

    case 'F':
      return [
        { weight: 16, passed: f.direction === 'up', hint: 'Mantenha a mão na vertical apontando para cima.' },
        { weight: 24, passed: isNotExtended(f.curls.index), finger: 'index', hint: 'Dobre/curve o dedo indicador para frente.' },
        { weight: 20, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 20, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar para cima.' },
        { weight: 20, passed: f.curls.pinky === 'extended', finger: 'pinky', hint: 'Estique o dedo mínimo para cima.' },
        { weight: 22, passed: !f.thumbTuckedUnderIndex && (f.thumbIndexTipDist < 0.65 || f.thumbSideOfIndex), partial: !f.thumbTuckedUnderIndex ? 0.5 : 0, finger: 'thumb', hint: 'Apoie o polegar pelo lado de fora do indicador dobrado.' },
      ]

    case 'L':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Mantenha a mão na vertical com o indicador para cima.' },
        { weight: 26, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique totalmente o dedo indicador para cima.' },
        { weight: 28, passed: f.thumbExtended && f.thumbIndexTipDist > 0.95, partial: f.thumbExtended ? 0.55 : 0, finger: 'thumb', hint: 'Abra bem o polegar para o lado formando 90° com o indicador.' },
        { weight: 14, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio na palma.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar na palma.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo na palma.' },
      ]

    case 'V':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte indicador e médio para cima.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador para cima.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 26, passed: f.indexMiddleTipDist >= 0.34, partial: f.indexMiddleTipDist >= 0.25 ? 0.45 : 0, finger: 'middle', hint: 'Separe bem indicador e médio em formato de V.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
        { weight: 14, passed: !f.thumbExtended, finger: 'thumb', hint: 'Dobre o polegar sobre os dedos fechados.' },
      ]

    case 'W':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte os três dedos para cima.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o dedo indicador para cima.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 22, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar para cima.' },
        { weight: 20, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo (4 dedos levantados formam o 4).' },
        { weight: 16, passed: !f.thumbExtended, finger: 'thumb', hint: 'Segure o dedo mínimo dobrado com o polegar.' },
      ]

    case 'G':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Em Libras, mantenha o indicador apontando para cima.' },
        { weight: 26, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o dedo indicador para cima.' },
        { weight: 28, passed: (f.thumbSideOfIndex || f.thumbPointsUp) && f.thumbIndexTipDist <= 0.98 && !f.thumbAcrossPalm, partial: f.thumbPointsUp ? 0.5 : 0, finger: 'thumb', hint: 'Deixe o polegar paralelo e próximo ao indicador (menos aberto que o L).' },
        { weight: 14, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
      ]

    case 'M':
      return [
        { weight: 28, passed: f.direction === 'down', hint: 'Vire a mão apontando os três dedos diretamente para baixo.' },
        { weight: 20, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador para baixo.' },
        { weight: 20, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para baixo.' },
        { weight: 20, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar para baixo (3 pernas do M).' },
        { weight: 16, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo.' },
        { weight: 12, passed: !f.thumbExtended, finger: 'thumb', hint: 'Mantenha o polegar recolhido.' },
      ]

    case 'N':
      return [
        { weight: 28, passed: f.direction === 'down', hint: 'Vire a mão apontando os dois dedos diretamente para baixo.' },
        { weight: 24, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador para baixo.' },
        { weight: 24, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para baixo (2 pernas do N).' },
        { weight: 16, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Dobre o dedo anelar (3 dedos formam M).' },
        { weight: 16, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo.' },
        { weight: 12, passed: !f.thumbExtended, finger: 'thumb', hint: 'Mantenha o polegar recolhido.' },
      ]

    case 'P':
      return [
        { weight: 28, passed: f.direction === 'side', partial: f.direction === 'down' ? 0.35 : 0, hint: 'Deite a mão na horizontal apontando indicador e médio para o lado.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador apontando para o lado.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio acompanhando o indicador.' },
        { weight: 16, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Dobre o dedo anelar.' },
        { weight: 16, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo.' },
        { weight: 14, passed: !f.thumbExtended, finger: 'thumb', hint: 'Apoie o polegar junto ao dedo médio.' },
      ]

    case 'Q':
      return [
        { weight: 30, passed: f.direction === 'down', hint: 'Vire a mão apontando o indicador diretamente para baixo.' },
        { weight: 28, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique apenas o indicador para baixo.' },
        { weight: 16, passed: isNotExtended(f.curls.middle), finger: 'middle', hint: 'Dobre o dedo médio (dois dedos para baixo formam N).' },
        { weight: 14, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Dobre o dedo anelar.' },
        { weight: 14, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo.' },
        { weight: 14, passed: !f.thumbExtended, finger: 'thumb', hint: 'Mantenha o polegar recolhido (aberto forma 7).' },
      ]

    case 'R':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte os dedos cruzados para cima.' },
        { weight: 20, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o dedo indicador para cima.' },
        { weight: 20, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 30, passed: f.indexMiddleCrossed, partial: f.indexMiddleTipDist < 0.28 ? 0.55 : 0, finger: 'middle', hint: 'Cruze bem o dedo médio por cima do indicador.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
        { weight: 12, passed: !f.thumbExtended, finger: 'thumb', hint: 'Dobre o polegar sobre os dedos fechados.' },
      ]

    case 'S':
    case '8':
      return [
        { weight: 18, passed: f.direction === 'up', hint: 'Mantenha o punho fechado voltado para a câmera.' },
        { weight: 16, passed: isFolded(f.curls.index), finger: 'index', hint: 'Feche totalmente o indicador.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche totalmente o dedo médio.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche totalmente o dedo anelar.' },
        { weight: 16, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche totalmente o dedo mínimo.' },
        { weight: 30, passed: f.thumbAcrossPalm, partial: !f.thumbExtended && !f.thumbPointsUp ? 0.55 : 0, finger: 'thumb', hint: 'Dobre o polegar atravessando pela frente dos dedos fechados.' },
      ]

    case 'T':
      return [
        { weight: 16, passed: f.direction === 'up', hint: 'Mantenha a mão na vertical apontando para cima.' },
        { weight: 24, passed: isNotExtended(f.curls.index), finger: 'index', hint: 'Dobre o indicador por cima do polegar.' },
        { weight: 20, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio para cima.' },
        { weight: 20, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar para cima.' },
        { weight: 20, passed: f.curls.pinky === 'extended', finger: 'pinky', hint: 'Estique o dedo mínimo para cima.' },
        { weight: 24, passed: f.thumbTuckedUnderIndex || f.thumbAcrossPalm, partial: !f.thumbExtended ? 0.55 : 0, finger: 'thumb', hint: 'Passe o polegar por dentro, encostado sob o indicador dobrado.' },
      ]

    case 'Y':
      return [
        { weight: 16, passed: f.direction === 'up' || f.direction === 'side', hint: 'Mostre a palma voltada para a câmera.' },
        { weight: 28, passed: f.thumbExtended, finger: 'thumb', hint: 'Estique bem o polegar para fora.' },
        { weight: 28, passed: f.curls.pinky === 'extended', finger: 'pinky', hint: 'Estique bem o dedo mínimo para fora.' },
        { weight: 16, passed: isFolded(f.curls.index), finger: 'index', hint: 'Feche o dedo indicador na palma.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio na palma.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar na palma.' },
      ]

    case '1': {
      // Accept both official LIBRAS cardinal 1 (thumb up, 4 fingers closed) and quantity 1 (index up)
      const cardinal = [
        { weight: 14, passed: f.direction === 'up' || f.direction === 'side', hint: 'Mantenha o polegar apontando para cima.' },
        { weight: 32, passed: f.thumbPointsUp && !f.thumbAcrossPalm, partial: f.thumbExtended ? 0.5 : 0, finger: 'thumb' as FingerName, hint: 'Estique o polegar para cima (ou apenas o indicador).' },
        { weight: 16, passed: isFolded(f.curls.index), finger: 'index' as FingerName, hint: 'Feche o indicador.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle' as FingerName, hint: 'Feche o dedo médio.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring' as FingerName, hint: 'Feche o dedo anelar.' },
        { weight: 16, passed: isFolded(f.curls.pinky), finger: 'pinky' as FingerName, hint: 'Feche o dedo mínimo.' },
      ]
      const quantity = [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte o indicador reto para cima.' },
        { weight: 30, passed: f.curls.index === 'extended', finger: 'index' as FingerName, hint: 'Estique apenas o indicador para cima.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle' as FingerName, hint: 'Feche o dedo médio na palma.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring' as FingerName, hint: 'Feche o dedo anelar na palma.' },
        { weight: 16, passed: isFolded(f.curls.pinky), finger: 'pinky' as FingerName, hint: 'Feche o dedo mínimo na palma.' },
        { weight: 20, passed: !f.thumbExtended, finger: 'thumb' as FingerName, hint: 'Recolha o polegar na frente da palma.' },
      ]
      return scoreChecks('1', cardinal).score >= scoreChecks('1', quantity).score ? cardinal : quantity
    }

    case '2': {
      // Accept both official LIBRAS cardinal 2 (thumb + index in horizontal L) and quantity 2 (index + middle up)
      const cardinal = [
        { weight: 16, passed: f.direction === 'side' || f.direction === 'up', hint: 'Estenda o indicador para o lado e o polegar para cima.' },
        { weight: 26, passed: f.curls.index === 'extended', finger: 'index' as FingerName, hint: 'Estique o indicador.' },
        { weight: 28, passed: f.thumbExtended || f.thumbPointsUp, finger: 'thumb' as FingerName, hint: 'Estique o polegar formando L com o indicador.' },
        { weight: 14, passed: isFolded(f.curls.middle), finger: 'middle' as FingerName, hint: 'Feche o dedo médio.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring' as FingerName, hint: 'Feche o dedo anelar.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky' as FingerName, hint: 'Feche o dedo mínimo.' },
      ]
      const quantity = [
        { weight: 18, passed: f.direction === 'up', hint: 'Aponte indicador e médio para cima.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index' as FingerName, hint: 'Estique o indicador.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle' as FingerName, hint: 'Estique o dedo médio.' },
        { weight: 22, passed: f.indexMiddleTipDist >= 0.3, partial: 0.45, finger: 'middle' as FingerName, hint: 'Separe indicador e médio.' },
        { weight: 14, passed: isFolded(f.curls.ring), finger: 'ring' as FingerName, hint: 'Feche o anelar.' },
        { weight: 14, passed: isFolded(f.curls.pinky), finger: 'pinky' as FingerName, hint: 'Feche o mínimo.' },
        { weight: 14, passed: !f.thumbExtended, finger: 'thumb' as FingerName, hint: 'Dobre o polegar.' },
      ]
      return scoreChecks('2', cardinal).score >= scoreChecks('2', quantity).score ? cardinal : quantity
    }

    case '3':
      return [
        { weight: 16, passed: f.direction === 'side' || f.direction === 'up', hint: 'Estenda os três dedos na horizontal ou para cima.' },
        { weight: 22, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o dedo indicador.' },
        { weight: 22, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio.' },
        { weight: 22, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar.' },
        { weight: 20, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Dobre o dedo mínimo.' },
        { weight: 16, passed: !f.thumbExtended, finger: 'thumb', hint: 'Dobre o polegar sobre o dedo mínimo.' },
      ]

    case '4':
      return [
        { weight: 16, passed: f.direction === 'side' || f.direction === 'up', hint: 'Estenda os quatro dedos na horizontal ou para cima.' },
        { weight: 18, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador.' },
        { weight: 18, passed: f.curls.middle === 'extended', finger: 'middle', hint: 'Estique o dedo médio.' },
        { weight: 18, passed: f.curls.ring === 'extended', finger: 'ring', hint: 'Estique o dedo anelar.' },
        { weight: 18, passed: f.curls.pinky === 'extended', finger: 'pinky', hint: 'Estique o dedo mínimo.' },
        { weight: 28, passed: !f.thumbExtended, finger: 'thumb', hint: 'Dobre o polegar na palma.' },
      ]

    case '5': {
      // Accept both official LIBRAS cardinal 5 (hooked index+middle, ring+pinky folded) and open 5 fingers
      const cardinal = [
        { weight: 16, passed: f.direction === 'up' || f.direction === 'side', hint: 'Mantenha a mão voltada para a câmera.' },
        { weight: 26, passed: f.curls.index === 'curved', partial: f.curls.index === 'extended' ? 0.35 : 0, finger: 'index' as FingerName, hint: 'Curve o indicador em formato de gancho.' },
        { weight: 26, passed: f.curls.middle === 'curved', partial: f.curls.middle === 'extended' ? 0.35 : 0, finger: 'middle' as FingerName, hint: 'Curve o dedo médio em gancho acompanhando o indicador.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring' as FingerName, hint: 'Dobre o dedo anelar.' },
        { weight: 16, passed: isFolded(f.curls.pinky), finger: 'pinky' as FingerName, hint: 'Dobre o dedo mínimo.' },
        { weight: 16, passed: !f.thumbExtended, finger: 'thumb' as FingerName, hint: 'Apoie o polegar na frente dos dedos dobrados.' },
      ]
      const openPalm = [
        { weight: 16, passed: f.direction === 'up', hint: 'Mostre a palma aberta voltada para a câmera.' },
        { weight: 24, passed: f.thumbExtended, finger: 'thumb' as FingerName, hint: 'Abra bem o polegar para fora.' },
        { weight: 18, passed: f.curls.index === 'extended', finger: 'index' as FingerName, hint: 'Estique o indicador.' },
        { weight: 18, passed: f.curls.middle === 'extended', finger: 'middle' as FingerName, hint: 'Estique o dedo médio.' },
        { weight: 18, passed: f.curls.ring === 'extended', finger: 'ring' as FingerName, hint: 'Estique o dedo anelar.' },
        { weight: 18, passed: f.curls.pinky === 'extended', finger: 'pinky' as FingerName, hint: 'Estique o dedo mínimo.' },
      ]
      return scoreChecks('5', cardinal).score >= scoreChecks('5', openPalm).score ? cardinal : openPalm
    }

    case '6':
      return [
        { weight: 14, passed: f.direction === 'up' || f.direction === 'side', hint: 'Mantenha o punho ereto com o polegar para cima.' },
        { weight: 32, passed: f.thumbPointsUp && !f.thumbAcrossPalm, partial: f.thumbExtended ? 0.5 : 0, finger: 'thumb', hint: 'Estique o polegar apontando diretamente para cima.' },
        { weight: 16, passed: isFolded(f.curls.index), finger: 'index', hint: 'Feche o indicador formando o corpo do 6.' },
        { weight: 16, passed: isFolded(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio.' },
        { weight: 16, passed: isFolded(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 16, passed: isFolded(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
      ]

    case '7':
      return [
        { weight: 26, passed: f.direction === 'down' || f.direction === 'side', hint: 'Vire a mão apontando o indicador e o polegar para baixo ou na diagonal.' },
        { weight: 26, passed: f.curls.index === 'extended', finger: 'index', hint: 'Estique o indicador apontando para baixo.' },
        { weight: 28, passed: f.thumbExtended && f.thumbIndexTipDist > 0.72, partial: f.thumbExtended ? 0.5 : 0, finger: 'thumb', hint: 'Abra bem o polegar formando o formato do 7.' },
        { weight: 14, passed: isNotExtended(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio.' },
        { weight: 14, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 14, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
      ]

    case '9':
      return [
        { weight: 22, passed: f.direction === 'down' || f.direction === 'side', hint: 'Gire o pulso virando a mão para baixo (inverso do 6).' },
        { weight: 32, passed: f.thumbPointsDown && !f.thumbAcrossPalm, partial: f.thumbExtended ? 0.45 : 0, finger: 'thumb', hint: 'Aponte o polegar diretamente para baixo.' },
        { weight: 16, passed: isNotExtended(f.curls.index), finger: 'index', hint: 'Feche o indicador.' },
        { weight: 16, passed: isNotExtended(f.curls.middle), finger: 'middle', hint: 'Feche o dedo médio.' },
        { weight: 16, passed: isNotExtended(f.curls.ring), finger: 'ring', hint: 'Feche o dedo anelar.' },
        { weight: 16, passed: isNotExtended(f.curls.pinky), finger: 'pinky', hint: 'Feche o dedo mínimo.' },
      ]

    default:
      return [{ weight: 100, passed: false, hint: 'Sinal ainda não configurado.' }]
  }
}

export function classifySign(
  landmarks: NormalizedLandmark[],
  candidateIds: string[],
): ClassificationMatch[] {
  const features = extractHandFeatures(landmarks)
  const results: ClassificationMatch[] = candidateIds.map((signId) => {
    const { score } = scoreChecks(signId, getChecksForSign(signId, features))
    return { signId, score }
  })
  results.sort((a, b) => b.score - a.score)
  return results
}

export function evaluateTargetSign(
  landmarks: NormalizedLandmark[],
  targetId: string,
  candidatePool: string[],
): SignEvaluation {
  const features = extractHandFeatures(landmarks)
  const { score, fingerStatus, feedback } = scoreChecks(targetId, getChecksForSign(targetId, features))
  const ranked = classifySign(landmarks, candidatePool)
  const top = ranked[0] ?? null

  return {
    targetId,
    score,
    matched: score >= MATCH_THRESHOLD,
    detectedId: top && top.score >= 68 ? top.signId : null,
    detectedConfidence: top ? top.score : 0,
    fingerStatus,
    feedback,
  }
}
