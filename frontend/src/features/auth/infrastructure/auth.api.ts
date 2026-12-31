import { apiFetch } from '@/shared/api/client'
import type {
  LoginInput,
  PasswordChangeInput,
  ProfileUpdateInput,
  RegisterInput,
  TokenEnvelope,
  User,
} from '../domain/auth.types'

export function fetchMe(signal?: AbortSignal): Promise<User> {
  return apiFetch<User>('/auth/me', { signal })
}

export function loginRequest(input: LoginInput): Promise<TokenEnvelope> {
  return apiFetch<TokenEnvelope>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function registerRequest(input: RegisterInput): Promise<TokenEnvelope> {
  return apiFetch<TokenEnvelope>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function demoLoginRequest(): Promise<TokenEnvelope> {
  return apiFetch<TokenEnvelope>('/auth/demo', { method: 'POST' })
}

export function googleLoginRequest(credential: string): Promise<TokenEnvelope> {
  return apiFetch<TokenEnvelope>('/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential }),
  })
}

export function updateProfileRequest(input: ProfileUpdateInput): Promise<TokenEnvelope> {
  return apiFetch<TokenEnvelope>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function changePasswordRequest(input: PasswordChangeInput): Promise<void> {
  return apiFetch<void>('/auth/password', {
    method: 'PUT',
    body: JSON.stringify(input),
  })
}
