import { apiFetch } from '@/shared/api/client'
import type { CurrencyCode } from '@/shared/lib/format'
import {
  toDashboardCategoryDistribution,
  toDashboardEvolution,
  toDashboardInsights,
  toDashboardKpis,
  type DashboardCategoryDistribution,
  type DashboardCategoryDistributionPayload,
  type DashboardEvolution,
  type DashboardEvolutionPayload,
  type DashboardInsights,
  type DashboardInsightsPayload,
  type DashboardKpis,
  type DashboardKpisPayload,
} from '../domain/dashboard.types'

export async function fetchDashboardKpis(
  month: string,
  currency: CurrencyCode,
  signal?: AbortSignal,
): Promise<DashboardKpis> {
  return toDashboardKpis(
    await apiFetch<DashboardKpisPayload>(`/dashboard/kpis?month=${month}&currency=${currency}`, {
      signal,
    }),
  )
}

export async function fetchDashboardEvolution(
  month: string,
  currency: CurrencyCode,
  signal?: AbortSignal,
): Promise<DashboardEvolution> {
  return toDashboardEvolution(
    await apiFetch<DashboardEvolutionPayload>(
      `/dashboard/evolution?month=${month}&currency=${currency}`,
      { signal },
    ),
  )
}

export async function fetchDashboardCategoryDistribution(
  month: string,
  currency: CurrencyCode,
  signal?: AbortSignal,
): Promise<DashboardCategoryDistribution> {
  return toDashboardCategoryDistribution(
    await apiFetch<DashboardCategoryDistributionPayload>(
      `/dashboard/expenses-by-category?month=${month}&currency=${currency}`,
      { signal },
    ),
  )
}

export async function fetchDashboardInsights(
  month: string,
  currency: CurrencyCode,
  signal?: AbortSignal,
): Promise<DashboardInsights> {
  return toDashboardInsights(
    await apiFetch<DashboardInsightsPayload>(
      `/dashboard/insights?month=${month}&currency=${currency}`,
      { signal },
    ),
  )
}
