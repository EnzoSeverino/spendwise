import { getToken } from '../auth/store'

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '')

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler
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

async function performFetch(
  path: string,
  options: RequestInit,
  accept: string,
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

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers })

  if (!response.ok) {
    if (
      response.status === 401 &&
      token !== null &&
      !/^\/auth\/(login|register|demo)(?:$|\?)/.test(path)
    ) {
      unauthorizedHandler?.()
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
