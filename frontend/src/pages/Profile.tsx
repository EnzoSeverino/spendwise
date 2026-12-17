import { Camera, Trash2 } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useChangePassword, useUpdateProfile } from '../api/auth'
import { useAuth } from '../auth/store'
import { DemoNotice } from '../components/DemoNotice'
import { errorMessage } from '../lib/errors'

const MAX_AVATAR_DATA_CHARS = 140_000
const AVATAR_SIZE_PX = 160

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('El archivo no es una imagen válida'))
      image.onload = () => {
        const canvas = document.createElement('canvas')
        canvas.width = AVATAR_SIZE_PX
        canvas.height = AVATAR_SIZE_PX
        const ctx = canvas.getContext('2d')
        if (ctx === null) {
          reject(new Error('No se pudo procesar la imagen'))
          return
        }
        // Center-crop to a square before scaling cleanly to 160x160.
        const side = Math.min(image.naturalWidth, image.naturalHeight)
        const sx = (image.naturalWidth - side) / 2
        const sy = (image.naturalHeight - side) / 2
        ctx.drawImage(image, sx, sy, side, side, 0, 0, AVATAR_SIZE_PX, AVATAR_SIZE_PX)

        let dataUrl = canvas.toDataURL('image/webp', 0.82)
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.82)
        }
        if (dataUrl.length > MAX_AVATAR_DATA_CHARS) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.65)
        }
        if (dataUrl.length > MAX_AVATAR_DATA_CHARS) {
          reject(new Error('La imagen sigue siendo demasiado pesada luego de comprimirla'))
          return
        }
        resolve(dataUrl)
      }
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

const INPUT_CLASSES =
  'mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2'

export default function Profile() {
  const { user, updateSession } = useAuth()
  const isDemo = user?.is_demo === true
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [profileNotice, setProfileNotice] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordLocalError, setPasswordLocalError] = useState<string | null>(null)
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null)

  const updateProfile = useUpdateProfile()
  const changePassword = useChangePassword()

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file === undefined) return
    setAvatarError(null)
    setProfileNotice(null)
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('Usá una imagen PNG, JPG o WebP')
      return
    }
    try {
      const resized = await resizeImageToDataUrl(file)
      setAvatarUrl(resized)
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : 'No se pudo procesar la imagen')
    }
  }

  const handleProfileSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return
    setProfileNotice(null)
    setAvatarError(null)
    updateProfile.reset()
    const trimmedName = fullName.trim()
    if (!trimmedName) {
      setAvatarError('Ingresá tu nombre completo')
      return
    }
    updateProfile.mutate(
      { full_name: trimmedName, email: email.trim(), avatar_url: avatarUrl },
      {
        onSuccess: (envelope) => {
          updateSession(envelope)
          setFullName(envelope.user.full_name)
          setEmail(envelope.user.email)
          setAvatarUrl(envelope.user.avatar_url ?? null)
          setProfileNotice('Perfil actualizado correctamente.')
        },
      },
    )
  }

  const handlePasswordSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return
    setPasswordLocalError(null)
    setPasswordNotice(null)
    changePassword.reset()
    if (newPassword !== confirmPassword) {
      setPasswordLocalError('Las contraseñas nuevas no coinciden')
      return
    }
    changePassword.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('')
          setNewPassword('')
          setConfirmPassword('')
          setPasswordNotice('Contraseña actualizada correctamente.')
        },
      },
    )
  }

  return (
    <section className="max-w-3xl">
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
        Mi perfil
      </h1>
      <p className="mt-1 text-[15px] text-[#464554]">
        Administrá tus datos personales, foto de perfil y contraseña.
      </p>

      <div className="mt-6">
        <DemoNotice />
      </div>

      <div className="mt-6 space-y-6">
        <section className="rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-[#171B26]">
            Datos personales y foto
          </h2>

          <div className="mt-5 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            {avatarUrl !== null ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="h-20 w-20 shrink-0 rounded-full border border-[#C7C4D7]/50 object-cover"
              />
            ) : (
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] font-display text-2xl font-bold text-[#4648D4]">
                {initials(fullName || user?.full_name || '')}
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={isDemo}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-3.5 py-2 text-sm font-semibold text-[#171B26] transition-colors hover:bg-[#F2F3FF] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Camera size={16} aria-hidden="true" />
                Subir foto
              </button>
              {avatarUrl !== null && (
                <button
                  type="button"
                  disabled={isDemo}
                  onClick={() => {
                    setAvatarUrl(null)
                    setProfileNotice(null)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#FFDAD6] px-3 py-2 text-sm font-semibold text-[#BA1A1A] transition-colors hover:bg-[#FFDAD6]/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  Quitar foto
                </button>
              )}
              <p className="w-full text-xs text-[#464554]">
                PNG, JPG o WebP. Se optimiza automáticamente en tu navegador.
              </p>
            </div>
          </div>

          {(avatarError !== null || updateProfile.isError) && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {avatarError ?? errorMessage(updateProfile.error)}
            </p>
          )}

          {profileNotice !== null && (
            <p
              role="status"
              className="mt-4 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
            >
              {profileNotice}
            </p>
          )}

          <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="profile-name" className="block text-sm font-medium text-[#171B26]">
                  Nombre completo
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  maxLength={255}
                  disabled={isDemo}
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  className={INPUT_CLASSES}
                />
              </div>
              <div>
                <label htmlFor="profile-email" className="block text-sm font-medium text-[#171B26]">
                  Email
                </label>
                <input
                  id="profile-email"
                  type="email"
                  required
                  maxLength={255}
                  disabled={isDemo}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={INPUT_CLASSES}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={updateProfile.isPending || isDemo}
                className="rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {updateProfile.isPending ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-[#171B26]">Cambiar contraseña</h2>

          {(passwordLocalError !== null || changePassword.isError) && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {passwordLocalError ?? errorMessage(changePassword.error)}
            </p>
          )}

          {passwordNotice !== null && (
            <p
              role="status"
              className="mt-4 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
            >
              {passwordNotice}
            </p>
          )}

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-[#171B26]">
                Contraseña actual
              </label>
              <input
                id="current-password"
                type="password"
                required
                autoComplete="current-password"
                disabled={isDemo}
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={INPUT_CLASSES}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="new-password" className="block text-sm font-medium text-[#171B26]">
                  Nueva contraseña
                </label>
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  disabled={isDemo}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className={INPUT_CLASSES}
                />
              </div>
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-sm font-medium text-[#171B26]"
                >
                  Confirmar contraseña
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  disabled={isDemo}
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className={INPUT_CLASSES}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={changePassword.isPending || isDemo}
                className="rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {changePassword.isPending ? 'Actualizando…' : 'Actualizar contraseña'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </section>
  )
}
