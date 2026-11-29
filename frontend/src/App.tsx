import { FormEvent, useEffect, useState } from 'react'
import { LearningDashboard } from './components/LearningDashboard'
import { fetchProgress, type ProgressSummary, type User } from './lib/api'

type HealthState = 'checking' | 'online' | 'offline'
type AuthMode = 'login' | 'register'

const apiUrl = import.meta.env.VITE_API_URL

function App() {
  const [health, setHealth] = useState<HealthState>('checking')
  const [mode, setMode] = useState<AuthMode>('register')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [user, setUser] = useState<User | null>(null)
  const [progress, setProgress] = useState<ProgressSummary | null>(null)
  const [isLoadingProgress, setIsLoadingProgress] = useState(false)
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [currentPath, setCurrentPath] = useState(window.location.pathname)
  const [isCheckingSession, setIsCheckingSession] = useState(window.location.pathname === '/home')
  const [toast, setToast] = useState('')

  useEffect(() => {
    fetch(`${apiUrl}/health`)
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable')
        setHealth('online')
      })
      .catch(() => setHealth('offline'))
  }, [])

  useEffect(() => {
    function handlePopState() {
      setCurrentPath(window.location.pathname)
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (currentPath !== '/home') return

    setIsCheckingSession(true)
    fetch(`${apiUrl}/auth/me`, { credentials: 'include' })
      .then((response) => {
        if (!response.ok) throw new Error('Sessão expirada')
        return response.json()
      })
      .then((data) => {
        setUser(data.user)
        setIsLoadingProgress(true)
        return fetchProgress()
          .then((summary) => setProgress(summary))
          .catch(() => setProgress(null))
          .finally(() => setIsLoadingProgress(false))
      })
      .catch(() => navigate('/'))
      .finally(() => setIsCheckingSession(false))
  }, [currentPath])

  function navigate(path: string) {
    window.history.pushState({}, '', path)
    setCurrentPath(path)
  }

  function showToast(text: string) {
    setToast(text)
    window.setTimeout(() => setToast(''), 3500)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMessage('')

    if (mode === 'register' && password !== confirmPassword) {
      setMessage('As senhas não coincidem.')
      return
    }

    setIsSubmitting(true)

    try {
      const response = await fetch(`${apiUrl}/auth/${mode}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error ?? 'Não foi possível concluir a operação.')
      setPassword('')
      setConfirmPassword('')
      if (mode === 'login') {
        setUser(data.user)
        showToast('Login realizado com sucesso.')
        navigate('/home')
      } else {
        setMode('login')
        setMessage('Conta criada. Entre para continuar.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir a operação.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleLogout() {
    await fetch(`${apiUrl}/auth/logout`, { method: 'POST', credentials: 'include' })
    setUser(null)
    setProgress(null)
    navigate('/')
  }

  if (currentPath === '/home') {
    if (isCheckingSession) return <main className="route-state">Carregando seu espaço...</main>

    return (
      <>
        {toast && <div className="toast" role="status">{toast}</div>}
        <LearningDashboard
          user={user}
          progress={progress}
          isLoadingProgress={isLoadingProgress}
          onProgressUpdated={(updated, completed) => {
            setProgress(updated)
            showToast(
              completed
                ? 'Lição concluída e marcada como feita na sua trilha!'
                : 'Tentativa registrada. Valide pelo menos 60% dos sinais para concluir a lição.',
            )
          }}
          onUserUpdated={(updatedUser) => setUser(updatedUser)}
          onAccountDeleted={() => {
            setUser(null)
            setProgress(null)
            navigate('/')
            showToast('Sua conta foi excluída permanentemente.')
          }}
          onNotify={showToast}
          onLogout={handleLogout}
        />
      </>
    )
  }

  return (
    <main className="shell">
      {toast && <div className="toast" role="status">{toast}</div>}
      <section className="hero">
        <div className="hero-copy">
          <div className="brand-mark" aria-hidden="true">
            <img src="/logo.svg" alt="" className="brand-mark-logo" />
          </div>
          <p className="eyebrow">Plataforma de acessibilidade</p>
          <h1>Librando</h1>
          <p className="intro">
            Comunicação que aproxima. Um espaço para aprender, praticar Libras pela webcam e evoluir no seu ritmo.
          </p>
        </div>

        <div className="auth-panel">
          {user ? (
            <div className="welcome-state">
              <p className="eyebrow">Acesso liberado</p>
              <h2>Olá, {user.name}.</h2>
              <p>Sua trilha de Libras com reconhecimento por webcam está pronta.</p>
              <div className="welcome-actions">
                <button className="primary-button" type="button" onClick={() => navigate('/home')}>
                  Abrir minha trilha
                </button>
                <button className="secondary-button" type="button" onClick={handleLogout}>Sair</button>
              </div>
            </div>
          ) : (
            <>
              <div className="auth-heading">
                <p className="eyebrow">Entre na comunidade</p>
                <h2>{mode === 'register' ? 'Comece sua jornada.' : 'Que bom ver você.'}</h2>
              </div>
              <div className="auth-tabs" role="tablist" aria-label="Autenticação">
                <button className={mode === 'register' ? 'active' : ''} type="button" onClick={() => { setMode('register'); setMessage(''); setConfirmPassword('') }}>Criar conta</button>
                <button className={mode === 'login' ? 'active' : ''} type="button" onClick={() => { setMode('login'); setMessage(''); setConfirmPassword('') }}>Entrar</button>
              </div>
              <form onSubmit={handleSubmit}>
                {mode === 'register' && (
                  <label>
                    Nome
                    <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Como podemos chamar você?" required />
                  </label>
                )}
                <label>
                  Email
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" required />
                </label>
                <label>
                  Senha
                  <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Mínimo de 6 caracteres" minLength={6} required />
                </label>
                {mode === 'register' && (
                  <label>
                    Confirmar senha
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      placeholder="Digite a senha novamente"
                      minLength={6}
                      required
                      aria-invalid={confirmPassword.length > 0 && confirmPassword !== password}
                    />
                    {confirmPassword.length > 0 && confirmPassword !== password && (
                      <span className="field-error">As senhas não coincidem.</span>
                    )}
                  </label>
                )}
                <button className="primary-button" type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Aguarde...' : mode === 'register' ? 'Criar minha conta' : 'Entrar na conta'}
                </button>
              </form>
              {message && <p className="form-message" role="status">{message}</p>}
            </>
          )}
        </div>
      </section>

      <section className="workspace" aria-label="Visão geral">
        <div className="section-heading">
          <p className="eyebrow">Como funciona</p>
          <h2>Trilhas guiadas com visão computacional direto no navegador.</h2>
        </div>
        <div className="feature-grid">
          <article>
            <span>01</span>
            <h3>Aprender</h3>
            <p>Módulos progressivos de datilologia, números e vocabulário com guia visual dedo a dedo.</p>
          </article>
          <article>
            <span>02</span>
            <h3>Praticar na webcam</h3>
            <p>MediaPipe HandLandmarker acompanha os 21 pontos da sua mão em tempo real, com privacidade local.</p>
          </article>
          <article>
            <span>03</span>
            <h3>Evoluir</h3>
            <p>Mantenha sua sequência diária, acompanhe sua precisão e veja seu avanço em cada lição.</p>
          </article>
        </div>
      </section>
    </main>
  )
}

export default App
