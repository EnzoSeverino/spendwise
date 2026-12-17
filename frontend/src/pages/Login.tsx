import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ApiError, apiFetch } from '../api/client'
import { useAuth, type TokenEnvelope } from '../auth/store'

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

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

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Iniciar sesión</h1>
        <p className="mt-1 text-sm text-slate-600">Inicia sesión en tu cuenta de SpendWise.</p>

        {error !== null && (
          <p
            role="alert"
            className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 md:py-2 text-slate-900 focus:border-[#6063EE] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-3 md:py-2 text-slate-900 focus:border-[#6063EE] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="w-full rounded-lg bg-[#6063EE] px-4 py-2.5 font-semibold text-white hover:bg-[#4A4DD4] disabled:opacity-60"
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
          disabled={demoMutation.isPending}
          className="mt-3 w-full rounded-lg border border-[#767586]/30 bg-[#2C303B]/60 px-4 py-2.5 font-semibold text-[#EEF0FF] hover:bg-[#2C303B] disabled:opacity-60"
        >
          {demoMutation.isPending ? 'Entrando…' : 'Probar Demo'}
        </button>

        <p className="mt-6 text-center text-sm text-slate-600">
          ¿No tienes cuenta?{' '}
          <Link to="/register" className="font-semibold text-[#6063EE] hover:underline">
            Crear cuenta gratis
          </Link>
        </p>

        <p className="mt-4 text-center text-sm">
          <Link to="/" className="text-slate-500 hover:underline">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  )
}
