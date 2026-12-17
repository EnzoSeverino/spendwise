import { useQueryClient } from '@tanstack/react-query'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  ApiError,
  apiFetch,
  cancelInFlightRefresh,
  logoutServerSession,
  setTokenRefreshedHandler,
  setUnauthorizedHandler,
} from '../api/client'

export interface User {
  id: string
  full_name: string
  email: string
  avatar_url?: string | null
  is_demo: boolean
}

export interface TokenEnvelope {
  user: User
  access_token: string
  token_type: 'bearer'
}

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous'

const TOKEN_KEY = 'spendwise.token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}

interface AuthContextValue {
  user: User | null
  status: AuthStatus
  bootstrapError: string | null
  retryBootstrap: () => void
  startSession: (envelope: TokenEnvelope) => void
  updateSession: (envelope: TokenEnvelope) => void
  endSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(getToken() !== null ? 'loading' : 'anonymous')
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [bootstrapAttempt, setBootstrapAttempt] = useState(0)
  const sessionVersionRef = useRef(0)

  const startSession = useCallback(
    (envelope: TokenEnvelope) => {
      sessionVersionRef.current += 1
      queryClient.clear()
      setToken(envelope.access_token)
      setUser(envelope.user)
      setBootstrapError(null)
      setStatus('authenticated')
    },
    [queryClient],
  )

  const updateSession = useCallback((envelope: TokenEnvelope) => {
    sessionVersionRef.current += 1
    setToken(envelope.access_token)
    setUser(envelope.user)
    setBootstrapError(null)
    setStatus('authenticated')
  }, [])

  const clearLocalSession = useCallback(() => {
    sessionVersionRef.current += 1
    clearToken()
    queryClient.clear()
    setUser(null)
    setBootstrapError(null)
    setStatus('anonymous')
  }, [queryClient])

  const endSession = useCallback(() => {
    cancelInFlightRefresh()
    logoutServerSession()
    clearLocalSession()
  }, [clearLocalSession])

  const retryBootstrap = useCallback(() => {
    if (getToken() === null) {
      clearLocalSession()
      return
    }
    setBootstrapError(null)
    setStatus('loading')
    setBootstrapAttempt((attempt) => attempt + 1)
  }, [clearLocalSession])

  useEffect(() => {
    setUnauthorizedHandler(clearLocalSession)
    setTokenRefreshedHandler((envelope) => {
      setToken(envelope.access_token)
      setUser(envelope.user)
      setBootstrapError(null)
      setStatus('authenticated')
    })
    return () => {
      setUnauthorizedHandler(null)
      setTokenRefreshedHandler(null)
    }
  }, [clearLocalSession])

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== TOKEN_KEY) return
      if (event.newValue === null) {
        clearLocalSession()
      } else if (event.newValue !== event.oldValue && status !== 'authenticated') {
        queryClient.clear()
        retryBootstrap()
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener('storage', handleStorage)
    }
  }, [clearLocalSession, queryClient, retryBootstrap, status])

  useEffect(() => {
    if (getToken() === null) return
    const controller = new AbortController()
    const version = sessionVersionRef.current

    apiFetch<User>('/auth/me', { signal: controller.signal })
      .then((me) => {
        if (controller.signal.aborted || sessionVersionRef.current !== version) return
        setUser(me)
        setBootstrapError(null)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || sessionVersionRef.current !== version) return
        if (error instanceof ApiError && error.status === 401) {
          // Stored token is expired or invalid: drop it and clear any cached data.
          clearToken()
          queryClient.clear()
          setUser(null)
          setBootstrapError(null)
          setStatus('anonymous')
          return
        }
        // Keep the stored token intact on transient/cold-start errors so the user can retry.
        setBootstrapError(
          error instanceof ApiError
            ? error.message
            : 'No pudimos verificar tu sesión. El servidor puede estar iniciándose.',
        )
      })

    return () => {
      controller.abort()
    }
  }, [bootstrapAttempt, queryClient])

  const value = useMemo(
    () => ({
      user,
      status,
      bootstrapError,
      retryBootstrap,
      startSession,
      updateSession,
      endSession,
    }),
    [user, status, bootstrapError, retryBootstrap, startSession, updateSession, endSession],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
