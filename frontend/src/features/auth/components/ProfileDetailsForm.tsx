import { useState, type FormEvent } from 'react'
import { errorMessage } from '@/shared/lib/errors'
import { useUpdateProfile } from '../application/useAuthMutations'
import type { TokenEnvelope, User } from '../domain/auth.types'
import { ProfileAvatarCard } from './ProfileAvatarCard'

const INPUT_CLASSES =
  'mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2'

interface ProfileDetailsFormProps {
  user: User | null
  isDemo: boolean
  onUpdated: (envelope: TokenEnvelope) => void
}

export function ProfileDetailsForm({ user, isDemo, onUpdated }: ProfileDetailsFormProps) {
  const [fullName, setFullName] = useState(user?.full_name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null)
  const [avatarError, setAvatarError] = useState<string | null>(null)
  const [profileNotice, setProfileNotice] = useState<string | null>(null)
  const updateProfile = useUpdateProfile()

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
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
          onUpdated(envelope)
          setFullName(envelope.user.full_name)
          setEmail(envelope.user.email)
          setAvatarUrl(envelope.user.avatar_url ?? null)
          setProfileNotice('Perfil actualizado correctamente.')
        },
      },
    )
  }

  return (
    <section className="rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
      <h2 className="font-display text-lg font-semibold text-[#171B26]">
        Datos personales y foto
      </h2>

      <ProfileAvatarCard
        fullName={fullName || user?.full_name || ''}
        avatarUrl={avatarUrl}
        isDemo={isDemo}
        onAvatarChange={setAvatarUrl}
        onError={setAvatarError}
        onClearNotice={() => setProfileNotice(null)}
      />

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

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
  )
}
