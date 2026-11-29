import { useState } from 'react'
import { LEARNING_MODULES, findLessonById, type LessonDefinition } from '../data/curriculum'
import type { ProgressSummary, User } from '../lib/api'
import { ProfileView, getUserInitials } from './ProfileView'
import { WebcamPractice } from './WebcamPractice'

type LearningDashboardProps = {
  user: User | null
  progress: ProgressSummary | null
  isLoadingProgress: boolean
  onProgressUpdated: (progress: ProgressSummary, completed: boolean) => void
  onUserUpdated: (user: User) => void
  onAccountDeleted: () => void
  onNotify: (message: string) => void
  onLogout: () => void
}

type ActiveView =
  | { kind: 'track' }
  | { kind: 'lesson'; lesson: LessonDefinition }
  | { kind: 'lab' }
  | { kind: 'profile' }

export function LearningDashboard({
  user,
  progress,
  isLoadingProgress,
  onProgressUpdated,
  onUserUpdated,
  onAccountDeleted,
  onNotify,
  onLogout,
}: LearningDashboardProps) {
  const [view, setView] = useState<ActiveView>({ kind: 'track' })

  const initials = getUserInitials(user?.name)
  const streakDays = progress?.streakDays ?? 0
  const completedCount = progress?.completedCount ?? 0
  const activeLessonsTotal = progress?.activeLessonsTotal ?? 7
  const overallPercent = activeLessonsTotal > 0 ? Math.round((completedCount / activeLessonsTotal) * 100) : 0

  return (
    <main className="home-page">
      <header className="home-header">
        <div className="home-brand">
          <div className="brand-mark brand-mark-dark" aria-hidden="true">
            <img src="/logo.svg" alt="" className="brand-mark-logo" />
          </div>
          <div>
            <strong>Librando</strong>
            <span>Trilha interativa por webcam</span>
          </div>
        </div>

        <nav className="home-nav" aria-label="Navegação do espaço de aprendizagem">
          <button
            type="button"
            className={view.kind === 'track' ? 'nav-pill active' : 'nav-pill'}
            onClick={() => setView({ kind: 'track' })}
          >
            Trilha
          </button>
          <button
            type="button"
            className={view.kind === 'lab' ? 'nav-pill active' : 'nav-pill'}
            onClick={() => setView({ kind: 'lab' })}
          >
            Laboratório Webcam
          </button>
          <button
            type="button"
            className={view.kind === 'profile' ? 'nav-pill nav-profile active' : 'nav-pill nav-profile'}
            onClick={() => setView({ kind: 'profile' })}
          >
            <span className="nav-avatar" aria-hidden="true">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="nav-avatar-img" />
              ) : (
                initials
              )}
            </span>
            Perfil
          </button>
          <button className="secondary-button header-logout" type="button" onClick={onLogout}>
            Sair
          </button>
        </nav>
      </header>

      <div className="dashboard-container">
        {view.kind === 'lesson' && (
          <WebcamPractice
            key={view.lesson.id}
            mode="lesson"
            lesson={view.lesson}
            onBack={() => setView({ kind: 'track' })}
            onCompleted={(updatedProgress, completed) => onProgressUpdated(updatedProgress, completed)}
          />
        )}

        {view.kind === 'lab' && (
          <WebcamPractice mode="lab" onBack={() => setView({ kind: 'track' })} />
        )}

        {view.kind === 'profile' && (
          <ProfileView
            user={user}
            progress={progress}
            onBack={() => setView({ kind: 'track' })}
            onUserUpdated={onUserUpdated}
            onAccountDeleted={onAccountDeleted}
            onNotify={onNotify}
          />
        )}

        {view.kind === 'track' && (
          <>
            <section className="dashboard-hero">
              <div>
                <p className="eyebrow">Seu espaço Librando</p>
                <h1>Olá, {user?.name}.</h1>
                <p className="dashboard-lead">
                  Pratique sinais em Libras usando a sua webcam com reconhecimento local via{' '}
                  <strong>MediaPipe HandLandmarker</strong> e acompanhe sua evolução módulo por módulo.
                </p>
              </div>

              <div className="stats-grid" aria-label="Resumo do seu progresso">
                <article>
                  <span>SEQUÊNCIA</span>
                  <strong>{isLoadingProgress ? '—' : `${streakDays}d`}</strong>
                  <small>Dias seguidos</small>
                </article>
                <article>
                  <span>LIÇÕES FEITAS</span>
                  <strong>{isLoadingProgress ? '—' : `${completedCount}/${activeLessonsTotal}`}</strong>
                  <small>{overallPercent}% concluído</small>
                </article>
              </div>
            </section>

            <section className="track-section" aria-label="Trilha de aprendizagem de Libras">
              {LEARNING_MODULES.map((mod) => {
                const modCompleted = mod.lessons.filter(
                  (lesson) => progress?.lessons?.[lesson.id]?.completed,
                ).length

                return (
                  <div
                    key={mod.id}
                    className={`module-block ${mod.available ? '' : 'module-block-upcoming'}`}
                  >
                    <div className="module-header">
                      <div>
                        <div className="module-meta-row">
                          <span className="eyebrow">{mod.code}</span>
                          <span className={`module-status-pill ${mod.available ? 'pill-active' : 'pill-soon'}`}>
                            {mod.available ? `Webcam ativa • ${modCompleted}/${mod.lessons.length}` : 'Em breve'}
                          </span>
                        </div>
                        <h2>{mod.title}</h2>
                        <p>{mod.description}</p>
                      </div>
                      <div className="model-tag">
                        <span>MODELO / DADOS</span>
                        <strong>{mod.modelNote}</strong>
                      </div>
                    </div>

                    <div className="lessons-grid">
                      {mod.lessons.map((lesson) => {
                        const saved = progress?.lessons?.[lesson.id]
                        const isDone = Boolean(saved?.completed)
                        const hasAttempts = Boolean(saved && saved.attempts > 0)

                        return (
                          <article
                            key={lesson.id}
                            className={`lesson-card ${isDone ? 'lesson-card-done' : ''} ${
                              lesson.available ? '' : 'lesson-card-locked'
                            }`}
                          >
                            <div className="lesson-card-top">
                              <span className="lesson-order">LIÇÃO 0{lesson.order}</span>
                              {lesson.available && (
                                <span
                                  className={`lesson-status-badge ${
                                    isDone
                                      ? 'lesson-status-done'
                                      : hasAttempts
                                        ? 'lesson-status-incomplete'
                                        : 'lesson-status-pending'
                                  }`}
                                >
                                  {isDone ? '✓ Feita' : hasAttempts ? 'Não concluída' : 'Não feita'}
                                </span>
                              )}
                            </div>

                            <h3>{lesson.title}</h3>
                            <p className="lesson-subtitle">{lesson.subtitle}</p>

                            {lesson.signs.length > 0 && (
                              <div className="sign-pill-row" aria-label="Sinais desta lição">
                                {(lesson.mode === 'spelling' && lesson.words
                                  ? lesson.words
                                  : lesson.signs
                                ).map((item) => (
                                  <span key={item} className="sign-pill">
                                    {item}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="lesson-card-footer">
                              <div className="lesson-stats">
                                {isDone && saved ? (
                                  <span>
                                    ✓ Feita {saved.attempts}x • Melhor precisão: <strong>{saved.bestAccuracy}%</strong>
                                  </span>
                                ) : hasAttempts && saved ? (
                                  <span>
                                    Tentativas: {saved.attempts} • Melhor precisão: <strong>{saved.bestAccuracy}%</strong>
                                  </span>
                                ) : (
                                  <span>~{lesson.estimatedMinutes} min na webcam</span>
                                )}
                              </div>

                              {lesson.available ? (
                                <button
                                  type="button"
                                  className={isDone ? 'ghost-button' : 'primary-button'}
                                  onClick={() => setView({ kind: 'lesson', lesson })}
                                >
                                  {isDone || hasAttempts ? 'Refazer atividade' : 'Iniciar atividade'}
                                </button>
                              ) : (
                                <span className="locked-label">Próxima etapa</span>
                              )}
                            </div>
                          </article>
                        )
                      })}
                    </div>
                  </div>
                )
              })}
            </section>

            {progress && progress.recentAttempts.length > 0 && (
              <section className="history-section" aria-label="Histórico recente de práticas">
                <span className="eyebrow">Histórico recente</span>
                <div className="history-list">
                  {progress.recentAttempts.slice(0, 5).map((attempt, index) => {
                    const meta = findLessonById(attempt.lessonId)
                    return (
                      <div key={`${attempt.lessonId}-${attempt.completedAt}-${index}`} className="history-row">
                        <div>
                          <strong>{meta?.title ?? attempt.lessonId}</strong>
                          <span>
                            {attempt.signsPassed.length} sinais validados • {attempt.durationSec}s
                          </span>
                        </div>
                        <div className="history-badges">
                          <span className={attempt.completed === false ? 'history-status-incomplete' : 'history-status-done'}>
                            {attempt.completed === false ? 'Não concluída' : 'Feita'}
                          </span>
                          <strong>{attempt.accuracy}% precisão</strong>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  )
}
