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

export interface LoginInput {
  email: string
  password: string
}

export interface RegisterInput {
  full_name: string
  email: string
  password: string
}

export interface ProfileUpdateInput {
  full_name: string
  email: string
  avatar_url: string | null
}

export interface PasswordChangeInput {
  current_password: string
  new_password: string
}
