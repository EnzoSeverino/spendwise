export interface RefreshTokenEnvelope {
  user: {
    id: string
    full_name: string
    email: string
    avatar_url?: string | null
    is_demo: boolean
  }
  access_token: string
  token_type: 'bearer'
}

export const TOKEN_KEY = 'spendwise.token'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY)
}
