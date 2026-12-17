import { useQuery } from '@tanstack/react-query'
import type { CurrencyCode } from '../lib/format'
import { apiFetch } from './client'

/** JSON shapes of the API: amounts are two-decimal strings (design D4). */
interface DashboardKpisPayload {
  month: string
  balance_total: string
  active_accounts: number
  income: string
  expense: string
  savings: string
  income_variation: number | null
  expense_variation: number | null
  savings_variation: number | null
}

/**
 * Public interface: the API's JSON contract with snake_case keys — the
 * `Account`/`Transaction` module convention — and amounts as numbers.
 */
export interface DashboardKpis {
  month: string
  balance_total: number
  active_accounts: number
  income: number
  expense: number
  savings: number
  income_variation: number | null
  expense_variation: number | null
  savings_variation: number | null
}

interface EvolutionPointPayload {
  month: string
  income: string
  expense: string
}

interface DashboardEvolutionPayload {
  month: string
  series: EvolutionPointPayload[]
}

export interface EvolutionPoint {
  month: string
  income: number
  expense: number
}

export interface DashboardEvolution {
  month: string
  series: EvolutionPoint[]
}

interface CategoryDistributionItemPayload {
  category_id: string
  name: string
  color: string
  icon_key: string
  amount: string
  percentage: number
}

interface DashboardCategoryDistributionPayload {
  month: string
  items: CategoryDistributionItemPayload[]
}

export interface CategoryDistributionItem {
  category_id: string
  name: string
  color: string
  icon_key: string
  amount: number
  percentage: number
}

export interface DashboardCategoryDistribution {
  month: string
  items: CategoryDistributionItem[]
}

export type InsightTone = 'positive' | 'warning' | 'alert' | 'info'

export type InsightKind =
  | 'category_spike'
  | 'category_drop'
  | 'budget_pace'
  | 'savings_rate'
  | 'top_category'

interface DashboardInsightPayload {
  id: string
  kind: InsightKind
  tone: InsightTone
  title: string
  description: string
  amount: string | null
  percentage: number | null
}

interface DashboardInsightsPayload {
  month: string
  items: DashboardInsightPayload[]
}

export interface DashboardInsight {
  id: string
  kind: InsightKind
  tone: InsightTone
  title: string
  description: string
  amount: number | null
  percentage: number | null
}

export interface DashboardInsights {
  month: string
  items: DashboardInsight[]
}

function toDashboardKpis(payload: DashboardKpisPayload): DashboardKpis {
  // Same keys as the JSON: only the amounts convert (the `toTransaction` precedent).
  return {
    ...payload,
    balance_total: Number(payload.balance_total),
    income: Number(payload.income),
    expense: Number(payload.expense),
    savings: Number(payload.savings),
  }
}

function toDashboardEvolution(payload: DashboardEvolutionPayload): DashboardEvolution {
  return {
    month: payload.month,
    series: payload.series.map((point) => ({
      ...point,
      income: Number(point.income),
      expense: Number(point.expense),
    })),
  }
}

function toDashboardCategoryDistribution(
  payload: DashboardCategoryDistributionPayload,
): DashboardCategoryDistribution {
  return {
    month: payload.month,
    items: payload.items.map((item) => ({ ...item, amount: Number(item.amount) })),
  }
}

function toDashboardInsights(payload: DashboardInsightsPayload): DashboardInsights {
  return {
    month: payload.month,
    items: payload.items.map((item) => ({
      ...item,
      amount: item.amount !== null ? Number(item.amount) : null,
    })),
  }
}

export function useDashboardKpis(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: ['dashboard', 'kpis', month, currency],
    queryFn: async ({ signal }) =>
      toDashboardKpis(
        await apiFetch<DashboardKpisPayload>(`/dashboard/kpis?month=${month}&currency=${currency}`, {
          signal,
        }),
      ),
  })
}

export function useDashboardEvolution(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: ['dashboard', 'evolution', month, currency],
    queryFn: async ({ signal }) =>
      toDashboardEvolution(
        await apiFetch<DashboardEvolutionPayload>(
          `/dashboard/evolution?month=${month}&currency=${currency}`,
          { signal },
        ),
      ),
  })
}

export function useDashboardCategoryDistribution(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: ['dashboard', 'distribution', month, currency],
    queryFn: async ({ signal }) =>
      toDashboardCategoryDistribution(
        await apiFetch<DashboardCategoryDistributionPayload>(
          `/dashboard/expenses-by-category?month=${month}&currency=${currency}`,
          { signal },
        ),
      ),
  })
}

export function useDashboardInsights(month: string, currency: CurrencyCode = 'ARS') {
  return useQuery({
    queryKey: ['dashboard', 'insights', month, currency],
    queryFn: async ({ signal }) =>
      toDashboardInsights(
        await apiFetch<DashboardInsightsPayload>(
          `/dashboard/insights?month=${month}&currency=${currency}`,
          { signal },
        ),
      ),
  })
}
