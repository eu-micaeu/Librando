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

function fingerHeight(state: FingerVisualState, fullHeight: number): number {
  if (state === 'up') return fullHeight
  if (state === 'curved') return Math.round(fullHeight * 0.62)
  return Math.round(fullHeight * 0.34)
}

function fingerFill(state: FingerVisualState, live?: 'ok' | 'adjust'): string {
  if (live === 'ok') return '#9fd18b'
  if (live === 'adjust') return '#ed8b73'
  if (state === 'up') return '#e4b363'
  if (state === 'curved') return '#7ec4b6'
  return 'rgba(245, 241, 232, 0.28)'
}

export function HandGuideDiagram({ sign, liveFingerStatus }: HandGuideDiagramProps) {
  const rotation = sign.orientation === 'down' ? 180 : sign.orientation === 'side' ? 90 : 0

  const indexH = fingerHeight(sign.fingers.index, 62)
  const middleH = fingerHeight(sign.fingers.middle, 68)
  const ringH = fingerHeight(sign.fingers.ring, 62)
  const pinkyH = fingerHeight(sign.fingers.pinky, 50)
  const thumbLen = fingerHeight(sign.fingers.thumb, 44)

  const fingersOrder: FingerName[] = ['thumb', 'index', 'middle', 'ring', 'pinky']

  return (
    <div className="hand-guide">
      <div className="hand-guide-visual">
        <svg viewBox="0 0 180 180" className="hand-svg" role="img" aria-label={`Guia de postura para o sinal ${sign.label}`}>
          <g transform={`rotate(${rotation} 90 95)`}>
            {/* Palm */}
            <rect
              x="54"
              y="88"
              width="74"
              height="60"
              rx="18"
              fill="rgba(245, 241, 232, 0.14)"
              stroke="rgba(245, 241, 232, 0.55)"
              strokeWidth="2"
            />
            {/* Thumb */}
            <rect
              x={sign.fingers.thumb === 'down' ? 54 : 26}
              y={sign.fingers.thumb === 'up' ? 96 : 108}
              width={sign.fingers.thumb === 'down' ? 40 : thumbLen}
              height="16"
              rx="8"
              transform={sign.fingers.thumb === 'up' ? 'rotate(-30 48 104)' : undefined}
              fill={fingerFill(sign.fingers.thumb, liveFingerStatus?.thumb)}
              stroke="#102a43"
              strokeWidth="1.5"
            />
            {/* Index */}
            <rect
              x="58"
              y={90 - indexH}
              width="14"
              height={indexH}
              rx="7"
              fill={fingerFill(sign.fingers.index, liveFingerStatus?.index)}
              stroke="#102a43"
              strokeWidth="1.5"
            />
            {/* Middle */}
            <rect
              x="76"
              y={90 - middleH}
              width="14"
              height={middleH}
              rx="7"
              fill={fingerFill(sign.fingers.middle, liveFingerStatus?.middle)}
              stroke="#102a43"
              strokeWidth="1.5"
            />
            {/* Ring */}
            <rect
              x="94"
              y={90 - ringH}
              width="14"
              height={ringH}
              rx="7"
              fill={fingerFill(sign.fingers.ring, liveFingerStatus?.ring)}
              stroke="#102a43"
              strokeWidth="1.5"
            />
            {/* Pinky */}
            <rect
              x="112"
              y={90 - pinkyH}
              width="13"
              height={pinkyH}
              rx="6.5"
              fill={fingerFill(sign.fingers.pinky, liveFingerStatus?.pinky)}
              stroke="#102a43"
              strokeWidth="1.5"
            />
          </g>
        </svg>
        <span className="direction-pill">{DIRECTION_LABELS[sign.orientation]}</span>
      </div>

      <div className="finger-checklist" aria-label="Configuração de cada dedo">
        {fingersOrder.map((finger) => {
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
