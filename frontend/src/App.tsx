import { useEffect, useState } from 'react'

type HealthState = 'checking' | 'online' | 'offline'

const apiUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:8080/api'

function App() {
  const [health, setHealth] = useState<HealthState>('checking')

  useEffect(() => {
    fetch(`${apiUrl}/health`)
      .then((response) => {
        if (!response.ok) throw new Error('API unavailable')
        setHealth('online')
      })
      .catch(() => setHealth('offline'))
  }, [])

  return (
    <main className="shell">
      <section className="hero">
        <div className="brand-mark" aria-hidden="true">L</div>
        <p className="eyebrow">Plataforma de acessibilidade</p>
        <h1>LibrasOn</h1>
        <p className="intro">
          Um espaço digital para aproximar comunicação, educação e comunidade em Libras.
        </p>
        <div className={`status status-${health}`}>
          <span className="status-dot" />
          {health === 'checking' && 'Conectando à API...'}
          {health === 'online' && 'API e banco conectados'}
          {health === 'offline' && 'API indisponível'}
        </div>
      </section>

      <section className="workspace" aria-label="Visão geral">
        <div className="section-heading">
          <p className="eyebrow">Próximo passo</p>
          <h2>Vamos construir essa experiência juntos.</h2>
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
