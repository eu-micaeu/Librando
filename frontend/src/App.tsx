import { FormEvent, useEffect, useState } from 'react'

type HealthState = 'checking' | 'online' | 'offline'
type AuthMode = 'login' | 'register'
type User = { id: string; name: string; email: string }

const apiUrl = import.meta.env.VITE_API_URL

function App() {
  const [health, setHealth] = useState<HealthState>('checking')
  const [mode, setMode] = useState<AuthMode>('register')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [user, setUser] = useState<User | null>(null)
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

    fetch(`${apiUrl}/auth/me`, { credentials: 'include' })
      .then((response) => {
        if (!response.ok) throw new Error('Sessão expirada')
        return response.json()
      })
      .then((data) => setUser(data.user))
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
    navigate('/')
  }

  if (currentPath === '/home') {
    if (isCheckingSession) return <main className="route-state">Carregando seu espaço...</main>

    return (
      <main className="home-page">
        {toast && <div className="toast" role="status">{toast}</div>}
        <header className="home-header">
          <div className="brand-mark brand-mark-dark" aria-hidden="true">L</div>
          <button className="secondary-button" type="button" onClick={handleLogout}>Sair</button>
        </header>
        <section className="home-content">
          <p className="eyebrow">Seu espaço LibrasOn</p>
          <h1>Olá, {user?.name}.</h1>
          <p>Seu caminho de aprendizagem começa aqui. Em breve você poderá acompanhar trilhas, práticas e conexões da comunidade.</p>
          <div className="home-note">
            <span>PRÓXIMA EXPERIÊNCIA</span>
            <strong>Conteúdos acessíveis para aprender no seu ritmo.</strong>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="shell">
      {toast && <div className="toast" role="status">{toast}</div>}
      <section className="hero">
        <div className="hero-copy">
          <div className="brand-mark" aria-hidden="true">L</div>
          <p className="eyebrow">Plataforma de acessibilidade</p>
          <h1>LibrasOn</h1>
          <p className="intro">
            Comunicação que aproxima. Um espaço para aprender, praticar e viver Libras com mais autonomia.
          </p>
          <div className={`status status-${health}`}>
            <span className="status-dot" />
            {health === 'checking' && 'Conectando à API...'}
            {health === 'online' && 'API e banco conectados'}
            {health === 'offline' && 'API indisponível'}
          </div>
        </div>

        <div className="auth-panel">
          {user ? (
            <div className="welcome-state">
              <p className="eyebrow">Acesso liberado</p>
              <h2>Olá, {user.name}.</h2>
              <p>Seu perfil está pronto para começar uma nova forma de conexão.</p>
              <button className="secondary-button" type="button" onClick={handleLogout}>Sair</button>
            </div>
          ) : (
            <>
              <div className="auth-heading">
                <p className="eyebrow">Entre na comunidade</p>
                <h2>{mode === 'register' ? 'Comece sua jornada.' : 'Que bom ver você.'}</h2>
              </div>
              <div className="auth-tabs" role="tablist" aria-label="Autenticação">
                <button className={mode === 'register' ? 'active' : ''} type="button" onClick={() => { setMode('register'); setMessage('') }}>Criar conta</button>
                <button className={mode === 'login' ? 'active' : ''} type="button" onClick={() => { setMode('login'); setMessage('') }}>Entrar</button>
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
          <p className="eyebrow">Próximo passo</p>
          <h2>Um começo simples para uma experiência mais acessível.</h2>
        </div>
        <div className="feature-grid">
          <article>
            <span>01</span>
            <h3>Aprender</h3>
            <p>Conteúdos e trilhas pensadas para diferentes ritmos de aprendizagem.</p>
          </article>
          <article>
            <span>02</span>
            <h3>Praticar</h3>
            <p>Interações para transformar conhecimento em comunicação cotidiana.</p>
          </article>
          <article>
            <span>03</span>
            <h3>Conectar</h3>
            <p>Uma comunidade que valoriza presença, clareza e acessibilidade.</p>
          </article>
        </div>
      </section>
    </main>
  )
}

export default App
