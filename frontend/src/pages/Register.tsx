import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth, type TokenEnvelope } from '../auth/store'
import { BrandLogo } from '../components/BrandLogo'
import { GoogleSignInButton } from '../components/GoogleSignInButton'
import { errorMessage } from '../lib/errors'
import { useSlowLoading } from '../lib/useSlowLoading'

export default function Register() {
  const navigate = useNavigate()
  const { startSession } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const registerMutation = useMutation({
    mutationFn: () =>
      apiFetch<TokenEnvelope>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ full_name: fullName, email, password }),
      }),
    onSuccess: (envelope) => {
      startSession(envelope)
      navigate('/dashboard', { replace: true })
    },
    onError: (mutationError) => setError(errorMessage(mutationError)),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    registerMutation.mutate()
  }

  const slowLoading = useSlowLoading(registerMutation.isPending)

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#C7C4D7]/40 bg-white p-8 shadow-sm">
        <div className="mb-6">
          <BrandLogo theme="light" />
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-[-0.01em] text-[#171B26]">
          Crear cuenta gratis
        </h1>
        <p className="mt-1 text-sm text-[#464554]">Empezá a organizar tus gastos en minutos.</p>

        {error !== null && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        {slowLoading && (
          <p
            role="status"
            className="mt-4 rounded-lg border border-[#E1E0FF] bg-[#F2F3FF] px-3 py-2 text-sm text-[#2F2EBE]"
          >
            Iniciando el servidor, esto puede demorar unos segundos la primera vez…
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="full-name" className="block text-sm font-medium text-[#171B26]">
              Nombre completo
            </label>
            <input
              id="full-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-[#171B26]">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-[#171B26]">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
            />
            <p className="mt-1 text-xs text-[#464554]">Mínimo 8 caracteres.</p>
          </div>

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="w-full rounded-lg bg-[#4648D4] px-4 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {registerMutation.isPending ? 'Creando cuenta…' : 'Crear cuenta gratis'}
          </button>
        </form>

        <GoogleSignInButton
          mode="signup"
          onSuccess={(envelope) => {
            startSession(envelope)
            navigate('/dashboard', { replace: true })
          }}
          onError={(message) => setError(message)}
        />

        <p className="mt-6 text-center text-sm text-[#464554]">
          ¿Ya tenés cuenta?{' '}
          <Link to="/login" className="font-semibold text-[#4648D4] hover:underline">
            Iniciar sesión
          </Link>
        </p>

        <p className="mt-4 text-center text-sm">
          <Link to="/" className="text-[#464554] hover:underline">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  )
}
