import { createContext, useContext } from 'react'
import type { AuthStatus, TokenEnvelope, User } from '../domain/auth.types'

export interface AuthContextValue {
  user: User | null
  status: AuthStatus
  bootstrapError: string | null
  retryBootstrap: () => void
  startSession: (envelope: TokenEnvelope) => void
  updateSession: (envelope: TokenEnvelope) => void
  endSession: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
