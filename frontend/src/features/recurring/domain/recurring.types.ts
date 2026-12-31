import type { CategoryType } from '@/features/categories/domain/category.types'

export type RecurringFrequency = 'weekly' | 'biweekly' | 'monthly' | 'yearly'
export type RecurringType = 'expense' | 'income'
export type RecurringFilter = 'all' | 'active' | 'paused'

export interface RecurringRulePayload {
  id: string
  type: RecurringType
  amount: string
  currency: string
  description: string
  frequency: RecurringFrequency
  next_run_date: string
  end_date: string | null
  is_active: boolean
  due_count: number
  monthly_equivalent: string
  account: { id: string; name: string; icon_key: string }
  category: { id: string; name: string; type: CategoryType; color: string; icon_key: string }
}

export interface RecurringRule {
  id: string
  type: RecurringType
  amount: number
  currency: string
  description: string
  frequency: RecurringFrequency
  next_run_date: string
  end_date: string | null
  is_active: boolean
  due_count: number
  monthly_equivalent: number
  account: { id: string; name: string; icon_key: string }
  category: { id: string; name: string; type: CategoryType; color: string; icon_key: string }
}

export interface RecurringRuleInput {
  type: RecurringType
  amount: string
  description: string
  account_id: string
  category_id: string
  frequency: RecurringFrequency
  next_run_date: string
  end_date: string | null
}

export interface RecurringMaterializeResult {
  generated: number
  rules_processed: number
}

export function toRecurringRule(payload: RecurringRulePayload): RecurringRule {
  return {
    ...payload,
    amount: Number(payload.amount),
    monthly_equivalent: Number(payload.monthly_equivalent),
  }
}
