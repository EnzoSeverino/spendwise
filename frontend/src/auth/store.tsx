import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { apiFetch } from '../api/client'

export interface User {
  id: string
  full_name: string
  email: string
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
  startSession: (envelope: TokenEnvelope) => void
  endSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [status, setStatus] = useState<AuthStatus>(getToken() !== null ? 'loading' : 'anonymous')

  useEffect(() => {
    if (getToken() === null) return
    let cancelled = false

    apiFetch<User>('/auth/me')
      .then((me) => {
        if (!cancelled) {
          setUser(me)
          setStatus('authenticated')
        }
      })
      .catch(() => {
        // Stored token is stale or invalid: drop it and stay anonymous.
        if (!cancelled) {
          clearToken()
          setStatus('anonymous')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const startSession = useCallback((envelope: TokenEnvelope) => {
    setToken(envelope.access_token)
    setUser(envelope.user)
    setStatus('authenticated')
  }, [])

  const endSession = useCallback(() => {
    clearToken()
    setUser(null)
    setStatus('anonymous')
  }, [])

  const value = useMemo(
    () => ({ user, status, startSession, endSession }),
    [user, status, startSession, endSession],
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
