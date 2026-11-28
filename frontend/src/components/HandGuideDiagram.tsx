import type { FingerName, FingerVisualState, HandDirection, SignDefinition } from '../data/curriculum'

type HandGuideDiagramProps = {
  sign: SignDefinition
  liveFingerStatus?: Record<FingerName, 'ok' | 'adjust'> | null
}

const FINGER_LABELS: Record<FingerName, string> = {
  thumb: 'Polegar',
  index: 'Indicador',
  middle: 'Médio',
  ring: 'Anelar',
  pinky: 'Mínimo',
}

const STATE_LABELS: Record<FingerVisualState, string> = {
  up: 'Estendido',
  curved: 'Curvado',
  down: 'Fechado',
}

const DIRECTION_LABELS: Record<HandDirection, string> = {
  up: '↑ Mão para cima',
  down: '↓ Mão para baixo',
  side: '→ Mão na horizontal',
}

const FINGERS_ORDER: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky']

export function HandGuideDiagram({ sign, liveFingerStatus }: HandGuideDiagramProps) {
  return (
    <div className="hand-guide">
      <div className="hand-guide-visual">
        <figure className="sign-photo-frame">
          <img
            src={`/signs/${sign.id}.png`}
            alt={`Exemplo oficial do sinal ${sign.label} em Libras`}
            className="sign-photo"
            width={160}
            height={160}
            loading="eager"
            decoding="async"
          />
        </figure>
        <div className="hand-guide-caption">
          <span className="direction-pill">{DIRECTION_LABELS[sign.orientation]}</span>
          <p className="hand-guide-source">Referência visual oficial de Libras (UFPR)</p>
        </div>
      </div>

      <div className="finger-checklist" aria-label="Configuração de cada dedo">
        {FINGERS_ORDER.map((finger) => {
          const live = liveFingerStatus?.[finger]
          return (
            <div key={finger} className={`finger-chip ${live ? `finger-chip-${live}` : ''}`}>
              <span className="finger-chip-name">{FINGER_LABELS[finger]}</span>
              <span className="finger-chip-state">{STATE_LABELS[sign.fingers[finger]]}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
