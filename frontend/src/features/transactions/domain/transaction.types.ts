import type { CategoryType } from '@/features/categories/domain/category.types'
import type { CurrencyCode } from '@/shared/lib/format'

export type TransactionType = 'income' | 'expense' | 'transfer'

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
export interface TransactionPayload {
  id: string
  type: TransactionType
  amount: string
  currency: string
  transaction_date: string
  description: string | null
  account: { id: string; name: string; icon_key: string }
  destination_account: { id: string; name: string; icon_key: string } | null
  category: { id: string; name: string; type: CategoryType; color: string; icon_key: string } | null
  installment_group_id: string | null
  installment_number: number | null
  installment_total: number | null
  recurring_rule_id: string | null
}

/**
 * Public interface: the API's JSON contract with snake_case keys — the
 * `Account`/`Category` module convention — and amounts as numbers.
 */
export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  currency: string
  /** ISO `YYYY-MM-DD` (BR-17 stores a DATE, no time of day). */
  transaction_date: string
  description: string | null
  account: { id: string; name: string; icon_key: string }
  destination_account: { id: string; name: string; icon_key: string } | null
  category: { id: string; name: string; type: CategoryType; color: string; icon_key: string } | null
  installment_group_id: string | null
  installment_number: number | null
  installment_total: number | null
  recurring_rule_id: string | null
}

/** Payload-shaped creation/update body: the API wants strings (design D10). */
export interface TransactionInput {
  type: TransactionType
  amount: string
  transaction_date: string
  account_id: string
  category_id: string | null
  destination_account_id: string | null
  description: string | null
  installments?: number
  amount_is_total?: boolean
}

export interface TransactionFilters {
  page: number
  search: string
  type: 'all' | TransactionType
  category_id: string | null
  account_id: string | null
  currency?: CurrencyCode | null
  /** Calendar month as `YYYY-MM`. */
  month: string | null
  /** Optional page size (the dashboard's "Últimas transacciones" asks for 5). */
  page_size?: number
}

export interface TransactionPagePayload {
  items: TransactionPayload[]
  total: number
  page: number
  page_size: number
}

export interface TransactionPage {
  items: Transaction[]
  total: number
  page: number
  page_size: number
}

export interface FormCategoryOption {
  id: string
  name: string
  type: CategoryType
  isArchived?: boolean
}

export interface FormAccountOption {
  id: string
  name: string
  icon_key: string
  currency: CurrencyCode
  isArchived?: boolean
}

export function toTransaction(payload: TransactionPayload): Transaction {
  // Same keys as the JSON: only the amount converts (the `toAccount` precedent).
  return { ...payload, amount: Number(payload.amount) }
}
