import { useMutation } from '@tanstack/react-query'
import type {
  LoginInput,
  PasswordChangeInput,
  ProfileUpdateInput,
  RegisterInput,
} from '../domain/auth.types'
import {
  changePasswordRequest,
  demoLoginRequest,
  loginRequest,
  registerRequest,
  updateProfileRequest,
} from '../infrastructure/auth.api'

export function useLogin() {
  return useMutation({
    mutationFn: (input: LoginInput) => loginRequest(input),
  })
}

export function useRegister() {
  return useMutation({
    mutationFn: (input: RegisterInput) => registerRequest(input),
  })
}

export function useDemoLogin() {
  return useMutation({
    mutationFn: () => demoLoginRequest(),
  })
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (input: ProfileUpdateInput) => updateProfileRequest(input),
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordChangeInput) => changePasswordRequest(input),
  })
}
