import { useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import { fetchUsdRates } from '../infrastructure/rates.api'

export function useUsdRates() {
  return useQuery({
    queryKey: [...QUERY_KEYS.rates, 'usd'] as const,
    queryFn: ({ signal }) => fetchUsdRates(signal),
    staleTime: 10 * 60 * 1000,
    retry: false,
  })
}
