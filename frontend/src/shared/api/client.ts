import { getToken, setToken, type RefreshTokenEnvelope } from './tokenStorage'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '')

type UnauthorizedHandler = () => void
type TokenRefreshedHandler = (envelope: RefreshTokenEnvelope) => void
type RefreshResult = 'refreshed' | 'unauthorized' | 'transient_error'

let unauthorizedHandler: UnauthorizedHandler | null = null
let tokenRefreshedHandler: TokenRefreshedHandler | null = null
let refreshPromise: Promise<RefreshResult> | null = null
let refreshGeneration = 0

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
}

export function setTokenRefreshedHandler(handler: TokenRefreshedHandler | null): void {
  tokenRefreshedHandler = handler
}

export function cancelInFlightRefresh(): void {
  refreshGeneration += 1
}

export function logoutServerSession(): void {
  void fetch(`${API_BASE}/auth/logout`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Requested-With': 'fetch' },
  }).catch(() => undefined)
}

export interface ApiErrorBody {
  code: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

async function runSingleTabRefresh(failedToken: string): Promise<RefreshResult> {
  const current = getToken()
  if (current !== null && current !== failedToken) {
    return 'refreshed'
  }
  const genAtStart = refreshGeneration
  try {
    const response = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'fetch',
      },
    })
    if (genAtStart !== refreshGeneration) {
      return 'unauthorized'
    }
    if (response.status === 401 || response.status === 403) {
      return 'unauthorized'
    }
    if (!response.ok) {
      return 'transient_error'
    }
    const envelope = (await response.json()) as RefreshTokenEnvelope
    if (!envelope?.access_token) {
      return 'transient_error'
    }
    if (genAtStart !== refreshGeneration) {
      return 'unauthorized'
    }
    setToken(envelope.access_token)
    tokenRefreshedHandler?.(envelope)
    return 'refreshed'
  } catch {
    return 'transient_error'
  }
}

async function attemptTokenRefresh(failedToken: string): Promise<RefreshResult> {
  if (refreshPromise !== null) {
    return refreshPromise
  }
  const task = (async (): Promise<RefreshResult> => {
    try {
      const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
      if (locks?.request !== undefined) {
        return await locks.request('spendwise-auth-refresh', () =>
          runSingleTabRefresh(failedToken),
        )
      }
      return await runSingleTabRefresh(failedToken)
    } finally {
      refreshPromise = null
    }
  })()
  refreshPromise = task
  return task
}

async function performFetch(
  path: string,
  options: RequestInit,
  accept: string,
  retried = false,
): Promise<Response> {
  const headers = new Headers(options.headers)
  headers.set('Accept', accept)
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const token = getToken()
  if (token !== null) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    const isAuthRoute = /^\/auth\/(login|register|demo|refresh|logout|google)(?:$|\?)/.test(path)
    if (response.status === 401 && token !== null && !isAuthRoute) {
      if (!retried) {
        const current = getToken()
        if (current !== null && current !== token) {
          return performFetch(path, options, accept, true)
        }
        const result = await attemptTokenRefresh(token)
        if (options.signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError')
        }
        if (result === 'refreshed') {
          return performFetch(path, options, accept, true)
        }
        if (result === 'unauthorized') {
          unauthorizedHandler?.()
        }
      } else {
        unauthorizedHandler?.()
      }
    }
    let body: Partial<ApiErrorBody> = {}
    try {
      body = (await response.json()) as Partial<ApiErrorBody>
    } catch {
      // Non-JSON error body: fall through to the generic message below.
    }
    throw new ApiError(
      response.status,
      body.code ?? 'UNKNOWN_ERROR',
      body.message ?? 'No se pudo completar la operación',
    )
  }

  return response
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await performFetch(path, options, 'application/json')

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export async function apiFetchBlob(path: string, options: RequestInit = {}): Promise<Blob> {
  const response = await performFetch(path, options, 'text/csv, */*')
  return response.blob()
}
