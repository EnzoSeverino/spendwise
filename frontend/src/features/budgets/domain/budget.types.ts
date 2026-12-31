import type { CurrencyCode } from '@/shared/lib/format'

export type BudgetStatus = 'ok' | 'warning' | 'exceeded'

export interface BudgetCategoryRef {
  id: string
  name: string
  color: string
  icon_key: string
  is_active: boolean
}

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
export interface BudgetPayload {
  id: string
  month: string
  category: BudgetCategoryRef
  limit_amount: string
  spent_amount: string
  percentage: number
  status: BudgetStatus
  currency: string
}

export interface Budget {
  id: string
  /** Calendar month as `YYYY-MM`. */
  month: string
  category: BudgetCategoryRef
  limit_amount: number
  spent_amount: number
  percentage: number
  status: BudgetStatus
  currency: string
}

/** Payload-shaped creation/update body: the API wants strings (design D10). */
export interface BudgetInput {
  category_id: string
  month: string
  limit_amount: string
  currency?: CurrencyCode
}

export interface BudgetCopyPayload {
  created: BudgetPayload[]
  skipped: number
}

export interface BudgetCopyResult {
  created: Budget[]
  skipped: number
}

export function toBudget(payload: BudgetPayload): Budget {
  return {
    ...payload,
    limit_amount: Number(payload.limit_amount),
    spent_amount: Number(payload.spent_amount),
  }
}
