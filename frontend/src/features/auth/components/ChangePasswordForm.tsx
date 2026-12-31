import { useState, type FormEvent } from 'react'
import { errorMessage } from '@/shared/lib/errors'
import { useChangePassword } from '../application/useAuthMutations'

const INPUT_CLASSES =
  'mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2'

interface ChangePasswordFormProps {
  isDemo: boolean
}

export function ChangePasswordForm({ isDemo }: ChangePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const changePassword = useChangePassword()

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return
    setLocalError(null)
    setNotice(null)
    changePassword.reset()
    if (newPassword !== confirmPassword) {
      setLocalError('Las contraseñas nuevas no coinciden')
      return
    }
    changePassword.mutate(
      { current_password: currentPassword, new_password: newPassword },
      {
        onSuccess: () => {
          setCurrentPassword('')
          setNewPassword('')
          setConfirmPassword('')
          setNotice('Contraseña actualizada correctamente.')
        },
      },
    )
  }

  return (
    <section className="rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
      <h2 className="font-display text-lg font-semibold text-[#171B26]">Cambiar contraseña</h2>

      {(localError !== null || changePassword.isError) && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {localError ?? errorMessage(changePassword.error)}
        </p>
      )}

      {notice !== null && (
        <p
          role="status"
          className="mt-4 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
        >
          {notice}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
            <label htmlFor="confirm-password" className="block text-sm font-medium text-[#171B26]">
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
  )
}
