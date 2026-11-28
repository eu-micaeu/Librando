import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { FingerName } from '../data/curriculum'

const MEDIAPIPE_WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.2.3/wasm'
const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task'

let cachedLandmarker: HandLandmarker | null = null
let pendingPromise: Promise<HandLandmarker> | null = null

export async function getHandLandmarker(): Promise<HandLandmarker> {
  if (cachedLandmarker) return cachedLandmarker
  if (pendingPromise) return pendingPromise

  pendingPromise = (async () => {
    const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL)

    try {
      cachedLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL_URL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      })
    } catch {
      cachedLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: HAND_LANDMARKER_MODEL_URL,
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.5,
      })
    }

    return cachedLandmarker
  })().catch((error) => {
    pendingPromise = null
    throw error
  })

  return pendingPromise
}

const HAND_CONNECTIONS: Array<[number, number, FingerName | 'palm']> = [
  [0, 1, 'thumb'],
  [1, 2, 'thumb'],
  [2, 3, 'thumb'],
  [3, 4, 'thumb'],
  [0, 5, 'palm'],
  [5, 6, 'index'],
  [6, 7, 'index'],
  [7, 8, 'index'],
  [5, 9, 'palm'],
  [9, 10, 'middle'],
  [10, 11, 'middle'],
  [11, 12, 'middle'],
  [9, 13, 'palm'],
  [13, 14, 'ring'],
  [14, 15, 'ring'],
  [15, 16, 'ring'],
  [13, 17, 'palm'],
  [0, 17, 'palm'],
  [17, 18, 'pinky'],
  [18, 19, 'pinky'],
  [19, 20, 'pinky'],
]

function fingerForLandmark(index: number): FingerName | 'palm' {
  if (index >= 1 && index <= 4) return 'thumb'
  if (index >= 5 && index <= 8) return 'index'
  if (index >= 9 && index <= 12) return 'middle'
  if (index >= 13 && index <= 16) return 'ring'
  if (index >= 17 && index <= 20) return 'pinky'
  return 'palm'
}

export function drawHandSkeleton(
  canvas: HTMLCanvasElement,
  landmarks: NormalizedLandmark[] | null,
  fingerStatus?: Record<FingerName, 'ok' | 'adjust'>,
  matched?: boolean,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!landmarks || landmarks.length < 21) return

  const w = canvas.width
  const h = canvas.height

  // Mirror X to match the mirrored self-view webcam video
  const point = (index: number) => ({
    x: (1 - landmarks[index].x) * w,
    y: landmarks[index].y * h,
  })

  ctx.lineCap = 'round'

  for (const [startIdx, endIdx, group] of HAND_CONNECTIONS) {
    const a = point(startIdx)
    const b = point(endIdx)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineWidth = group === 'palm' ? 2.5 : 3.5

    if (matched) {
      ctx.strokeStyle = '#9fd18b'
    } else if (group !== 'palm' && fingerStatus) {
      ctx.strokeStyle = fingerStatus[group] === 'ok' ? '#9fd18b' : '#e4b363'
    } else {
      ctx.strokeStyle = 'rgba(245, 241, 232, 0.8)'
    }
    ctx.stroke()
  }

  for (let i = 0; i < landmarks.length; i++) {
    const pt = point(i)
    const group = fingerForLandmark(i)
    const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20

    ctx.beginPath()
    ctx.arc(pt.x, pt.y, isTip ? 6 : 4, 0, Math.PI * 2)
    if (matched) {
      ctx.fillStyle = '#9fd18b'
    } else if (group !== 'palm' && fingerStatus) {
      ctx.fillStyle = fingerStatus[group] === 'ok' ? '#9fd18b' : '#ed8b73'
    } else {
      ctx.fillStyle = '#f5f1e8'
    }
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#102a43'
    ctx.stroke()
  }
}
