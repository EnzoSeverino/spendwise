import { useMutation } from '@tanstack/react-query'
import { apiFetch } from './client'
import type { TokenEnvelope } from '../auth/store'

export interface ProfileUpdateInput {
  full_name: string
  email: string
  avatar_url: string | null
}

export interface PasswordChangeInput {
  current_password: string
  new_password: string
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (input: ProfileUpdateInput) =>
      apiFetch<TokenEnvelope>('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordChangeInput) =>
      apiFetch<void>('/auth/password', {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
  })
}
