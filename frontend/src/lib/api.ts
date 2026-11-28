export type User = {
  id: string
  name: string
  email: string
}

export type LessonProgress = {
  lessonId: string
  moduleId: string
  completed: boolean
  bestAccuracy: number
  attempts: number
  masteredSigns: string[]
  xp: number
  lastPracticedAt: string
}

export type PracticeAttempt = {
  lessonId: string
  moduleId: string
  accuracy: number
  durationSec: number
  signsPassed: string[]
  xpEarned: number
  completedAt: string
}

export type ProgressSummary = {
  totalXp: number
  level: number
  streakDays: number
  completedCount: number
  activeLessonsTotal: number
  masteredSignsCount: number
  lessons: Record<string, LessonProgress>
  recentAttempts: PracticeAttempt[]
}

const apiUrl = import.meta.env.VITE_API_URL

export async function fetchProgress(): Promise<ProgressSummary> {
  const response = await fetch(`${apiUrl}/learning/progress`, {
    credentials: 'include',
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error ?? 'Não foi possível carregar seu progresso.')
  }
  return data.progress as ProgressSummary
}

export async function submitLessonCompletion(
  lessonId: string,
  payload: { accuracy: number; durationSec: number; signsPassed: string[] },
): Promise<{ xpEarned: number; progress: ProgressSummary }> {
  const response = await fetch(`${apiUrl}/learning/lessons/${encodeURIComponent(lessonId)}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error ?? 'Não foi possível salvar a lição.')
  }
  return {
    xpEarned: data.xpEarned as number,
    progress: data.progress as ProgressSummary,
  }
}
