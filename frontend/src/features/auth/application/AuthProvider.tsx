import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ApiError,
  cancelInFlightRefresh,
  logoutServerSession,
  setTokenRefreshedHandler,
  setUnauthorizedHandler,
} from '@/shared/api/client'
import { clearToken, getToken, setToken, TOKEN_KEY } from '@/shared/api/tokenStorage'
import type { AuthStatus, TokenEnvelope, User } from '../domain/auth.types'
import { fetchMe } from '../infrastructure/auth.api'
import { AuthContext } from './AuthContext'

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

    fetchMe(controller.signal)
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
