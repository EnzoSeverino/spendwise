import { useQuery } from '@tanstack/react-query'
import { apiFetch } from './client'

export type RateKind = 'oficial' | 'mep' | 'blue'

export interface RateQuote {
  compra: number
  venta: number
  updated_at: string | null
}

export interface UsdRates {
  oficial: RateQuote | null
  mep: RateQuote | null
  blue: RateQuote | null
  source: string
  cached_at: string
  stale: boolean
}

export const RATES_KEY = ['rates', 'usd'] as const

export function useUsdRates() {
  return useQuery({
    queryKey: RATES_KEY,
    queryFn: ({ signal }) => apiFetch<UsdRates>('/rates/usd', { signal }),
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}
