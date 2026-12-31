import { ApiError } from '@/shared/api/client'

export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}
