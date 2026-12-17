import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api/client'
import { useAuth, type TokenEnvelope } from '../auth/store'
import { BrandLogo } from '../components/BrandLogo'
import { GoogleSignInButton } from '../components/GoogleSignInButton'
import { errorMessage } from '../lib/errors'
import { useSlowLoading } from '../lib/useSlowLoading'

interface RedirectState {
  from?: { pathname?: string; search?: string }
}

function safeRedirectTarget(state: unknown): string {
  const from = (state as RedirectState | null)?.from
  const pathname = from?.pathname
  if (
    typeof pathname === 'string' &&
    pathname.startsWith('/') &&
    !pathname.startsWith('//') &&
    pathname !== '/login' &&
    pathname !== '/register'
  ) {
    return `${pathname}${typeof from?.search === 'string' ? from.search : ''}`
  }
  return '/dashboard'
}

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { startSession } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const enterApp = (envelope: TokenEnvelope) => {
    startSession(envelope)
    navigate(safeRedirectTarget(location.state), { replace: true })
  }

  const loginMutation = useMutation({
    mutationFn: () =>
      apiFetch<TokenEnvelope>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    onSuccess: enterApp,
    onError: (mutationError) => setError(errorMessage(mutationError)),
  })

  const demoMutation = useMutation({
    mutationFn: () => apiFetch<TokenEnvelope>('/auth/demo', { method: 'POST' }),
    onSuccess: enterApp,
    onError: (mutationError) => setError(errorMessage(mutationError)),
  })

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    loginMutation.mutate()
  }

  const slowLoading = useSlowLoading(loginMutation.isPending || demoMutation.isPending)

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#FAF8FF] px-4 py-8">
      <div className="w-full max-w-md rounded-2xl border border-[#C7C4D7]/40 bg-white p-8 shadow-sm">
        <div className="mb-6">
          <BrandLogo theme="light" />
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-[-0.01em] text-[#171B26]">
          Iniciar sesión
        </h1>
        <p className="mt-1 text-sm text-[#464554]">Iniciá sesión en tu cuenta de SpendWise.</p>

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
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
            />
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending || demoMutation.isPending}
            className="w-full rounded-lg bg-[#4648D4] px-4 py-2.5 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending ? 'Ingresando…' : 'Ingresar'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setError(null)
            demoMutation.mutate()
          }}
          disabled={loginMutation.isPending || demoMutation.isPending}
          className="mt-3 w-full rounded-lg border border-[#C7C4D7]/60 bg-[#F2F3FF] px-4 py-2.5 text-[14px] font-semibold text-[#4648D4] transition-colors hover:bg-[#E1E0FF] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {demoMutation.isPending ? 'Entrando…' : 'Probar Demo'}
        </button>

        <GoogleSignInButton
          mode="signin"
          onSuccess={enterApp}
          onError={(message) => setError(message)}
        />

        <p className="mt-6 text-center text-sm text-[#464554]">
          ¿No tenés cuenta?{' '}
          <Link to="/register" className="font-semibold text-[#4648D4] hover:underline">
            Crear cuenta gratis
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
