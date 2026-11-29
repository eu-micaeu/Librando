export type User = {
  id: string
  name: string
  email: string
  avatarUrl?: string
  createdAt?: string
}

export type LessonProgress = {
  lessonId: string
  moduleId: string
  completed: boolean
  bestAccuracy: number
  attempts: number
  lastPracticedAt: string
}

export type PracticeAttempt = {
  lessonId: string
  moduleId: string
  completed?: boolean
  accuracy: number
  durationSec: number
  signsPassed: string[]
  completedAt: string
}

export type ProgressSummary = {
  streakDays: number
  completedCount: number
  activeLessonsTotal: number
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
): Promise<{ completed: boolean; progress: ProgressSummary }> {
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
    completed: Boolean(data.completed),
    progress: data.progress as ProgressSummary,
  }
}

export async function updateProfileAvatar(avatarUrl: string): Promise<User> {
  const response = await fetch(`${apiUrl}/auth/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ avatarUrl }),
  })
  const data = await response.json()
  if (!response.ok) {
    throw new Error(data.error ?? 'Não foi possível atualizar a foto de perfil.')
  }
  return data.user as User
}

export async function deleteAccount(password: string): Promise<void> {
  const response = await fetch(`${apiUrl}/auth/me`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ password }),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error ?? 'Não foi possível deletar sua conta.')
  }
}
