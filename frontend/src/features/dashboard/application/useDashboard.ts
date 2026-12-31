import { useQuery } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { CurrencyCode } from '@/shared/lib/format'
import {
  fetchDashboardCategoryDistribution,
  fetchDashboardEvolution,
  fetchDashboardInsights,
  fetchDashboardKpis,
} from '../infrastructure/dashboard.api'

export function useDashboardKpis(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: [...QUERY_KEYS.dashboard, 'kpis', month, currency] as const,
    queryFn: ({ signal }) => fetchDashboardKpis(month, currency, signal),
  })
}

export function useDashboardEvolution(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: [...QUERY_KEYS.dashboard, 'evolution', month, currency] as const,
    queryFn: ({ signal }) => fetchDashboardEvolution(month, currency, signal),
  })
}

export function useDashboardCategoryDistribution(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: [...QUERY_KEYS.dashboard, 'distribution', month, currency] as const,
    queryFn: ({ signal }) => fetchDashboardCategoryDistribution(month, currency, signal),
  })
}

export function useDashboardInsights(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: [...QUERY_KEYS.dashboard, 'insights', month, currency] as const,
    queryFn: ({ signal }) => fetchDashboardInsights(month, currency, signal),
  })
}
