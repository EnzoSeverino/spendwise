import { apiFetch } from '@/shared/api/client'
import type { UsdRates } from '../domain/rates.types'

export function fetchUsdRates(signal?: AbortSignal): Promise<UsdRates> {
  return apiFetch<UsdRates>('/rates/usd', { signal })
}
