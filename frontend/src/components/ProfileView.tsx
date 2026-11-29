import { ChangeEvent, FormEvent, useRef, useState } from 'react'
import { deleteAccount, updateProfileAvatar, type ProgressSummary, type User } from '../lib/api'

type ProfileViewProps = {
  user: User | null
  progress: ProgressSummary | null
  onBack: () => void
  onUserUpdated: (user: User) => void
  onAccountDeleted: () => void
  onNotify: (message: string) => void
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_SIZE = 256

export function getUserInitials(name?: string): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function formatMemberSince(isoDate?: string): string {
  if (!isoDate) return '—'
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(parsed)
}

async function resizeAvatarToDataUrl(file: File): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Escolha uma imagem PNG, JPG ou WEBP.')
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'))
      element.src = objectUrl
    })

    const side = Math.min(img.naturalWidth, img.naturalHeight)
    const sx = Math.floor((img.naturalWidth - side) / 2)
    const sy = Math.floor((img.naturalHeight - side) / 2)

    const canvas = document.createElement('canvas')
    canvas.width = AVATAR_SIZE
    canvas.height = AVATAR_SIZE
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Não foi possível processar a imagem no navegador.')

    ctx.drawImage(img, sx, sy, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE)
    return canvas.toDataURL('image/jpeg', 0.85)
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function ProfileView({
  user,
  progress,
  onBack,
  onUserUpdated,
  onAccountDeleted,
  onNotify,
}: ProfileViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')

  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  const initials = getUserInitials(user?.name)
  const completedCount = progress?.completedCount ?? 0
  const activeLessonsTotal = progress?.activeLessonsTotal ?? 7
  const masteredSignsCount = progress?.masteredSignsCount ?? 0
  const streakDays = progress?.streakDays ?? 0

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setPhotoError('')
    setIsUpdatingPhoto(true)
    try {
      const dataUrl = await resizeAvatarToDataUrl(file)
      const updatedUser = await updateProfileAvatar(dataUrl)
      onUserUpdated(updatedUser)
      onNotify('Foto de perfil atualizada.')
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Não foi possível atualizar a foto de perfil.')
    } finally {
      setIsUpdatingPhoto(false)
    }
  }

  async function handleRemovePhoto() {
    setPhotoError('')
    setIsUpdatingPhoto(true)
    try {
      const updatedUser = await updateProfileAvatar('')
      onUserUpdated(updatedUser)
      onNotify('Foto de perfil removida.')
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : 'Não foi possível remover a foto de perfil.')
    } finally {
      setIsUpdatingPhoto(false)
    }
  }

  async function handleDeleteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDeleteError('')
    setIsDeleting(true)

    try {
      await deleteAccount(deletePassword)
      onAccountDeleted()
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Não foi possível deletar sua conta.')
      setIsDeleting(false)
    }
  }

  return (
    <section className="profile-section" aria-label="Perfil do usuário">
      <div className="profile-topbar">
        <div>
          <span className="eyebrow">Sua conta</span>
          <h1>Perfil</h1>
        </div>
        <button className="ghost-button" type="button" onClick={onBack}>
          ← Voltar à trilha
        </button>
      </div>

      <div className="profile-grid">
        <div className="profile-card">
          <div className="profile-avatar-row">
            <div className="profile-avatar-frame">
              {user?.avatarUrl ? (
                <img src={user.avatarUrl} alt={`Foto de perfil de ${user.name}`} className="profile-avatar-img" />
              ) : (
                <span className="profile-avatar-initials" aria-hidden="true">
                  {initials}
                </span>
              )}
            </div>

            <div className="profile-avatar-actions">
              <h2>{user?.name ?? 'Usuário'}</h2>
              <p className="profile-email-lead">{user?.email ?? '—'}</p>

              <div className="profile-photo-buttons">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  className="secondary-button"
                  disabled={isUpdatingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {isUpdatingPhoto ? 'Salvando...' : user?.avatarUrl ? 'Alterar foto' : 'Adicionar foto'}
                </button>
                {user?.avatarUrl && (
                  <button
                    type="button"
                    className="ghost-button"
                    disabled={isUpdatingPhoto}
                    onClick={handleRemovePhoto}
                  >
                    Remover foto
                  </button>
                )}
              </div>
              {photoError && <p className="profile-error" role="alert">{photoError}</p>}
            </div>
          </div>

          <dl className="profile-info-list">
            <div>
              <dt>Nome</dt>
              <dd>{user?.name ?? '—'}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd>{user?.email ?? '—'}</dd>
            </div>
            <div>
              <dt>Membro desde</dt>
              <dd>{formatMemberSince(user?.createdAt)}</dd>
            </div>
            <div>
              <dt>Resumo da trilha</dt>
              <dd>
                {completedCount}/{activeLessonsTotal} lições • {masteredSignsCount} sinais dominados • {streakDays}d de sequência
              </dd>
            </div>
          </dl>
        </div>

        <aside className="danger-card" aria-label="Exclusão de conta">
          <span className="eyebrow danger-eyebrow">Zona de perigo</span>
          <h2>Deletar conta</h2>
          <p className="danger-copy">
            Ao deletar sua conta, seus dados cadastrais, foto de perfil e todo o seu progresso na trilha serão removidos permanentemente. Esta ação não pode ser desfeita.
          </p>

          {!isConfirmingDelete ? (
            <button
              type="button"
              className="danger-button"
              onClick={() => {
                setIsConfirmingDelete(true)
                setDeleteError('')
              }}
            >
              Deletar minha conta
            </button>
          ) : (
            <form className="delete-confirm-form" onSubmit={handleDeleteSubmit}>
              <label>
                Confirme sua senha atual
                <input
                  type="password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  placeholder="Digite sua senha"
                  required
                  autoFocus
                />
              </label>

              {deleteError && <p className="profile-error" role="alert">{deleteError}</p>}

              <div className="delete-confirm-actions">
                <button type="submit" className="danger-button" disabled={isDeleting}>
                  {isDeleting ? 'Deletando...' : 'Confirmar exclusão'}
                </button>
                <button
                  type="button"
                  className="ghost-button"
                  disabled={isDeleting}
                  onClick={() => {
                    setIsConfirmingDelete(false)
                    setDeletePassword('')
                    setDeleteError('')
                  }}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}
        </aside>
      </div>
    </section>
  )
}
