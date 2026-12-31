/** JSON shapes of the API: amounts are two-decimal strings (design D4). */
export interface DashboardKpisPayload {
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

export interface EvolutionPointPayload {
  month: string
  income: string
  expense: string
}

export interface DashboardEvolutionPayload {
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

export interface CategoryDistributionItemPayload {
  category_id: string
  name: string
  color: string
  icon_key: string
  amount: string
  percentage: number
}

export interface DashboardCategoryDistributionPayload {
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

export interface DashboardInsightPayload {
  id: string
  kind: InsightKind
  tone: InsightTone
  title: string
  description: string
  amount: string | null
  percentage: number | null
}

export interface DashboardInsightsPayload {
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

export function toDashboardKpis(payload: DashboardKpisPayload): DashboardKpis {
  return {
    ...payload,
    balance_total: Number(payload.balance_total),
    income: Number(payload.income),
    expense: Number(payload.expense),
    savings: Number(payload.savings),
  }
}

export function toDashboardEvolution(payload: DashboardEvolutionPayload): DashboardEvolution {
  return {
    month: payload.month,
    series: payload.series.map((point) => ({
      ...point,
      income: Number(point.income),
      expense: Number(point.expense),
    })),
  }
}

export function toDashboardCategoryDistribution(
  payload: DashboardCategoryDistributionPayload,
): DashboardCategoryDistribution {
  return {
    month: payload.month,
    items: payload.items.map((item) => ({ ...item, amount: Number(item.amount) })),
  }
}

export function toDashboardInsights(payload: DashboardInsightsPayload): DashboardInsights {
  return {
    month: payload.month,
    items: payload.items.map((item) => ({
      ...item,
      amount: item.amount !== null ? Number(item.amount) : null,
    })),
  }
}
