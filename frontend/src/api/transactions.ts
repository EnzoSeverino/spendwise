import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CurrencyCode } from '../lib/format'
import { ACCOUNTS_KEY } from './accounts'
import { BUDGETS_KEY } from './budgets'
import { apiFetch, apiFetchBlob } from './client'
import type { CategoryType } from './categories'

export type TransactionType = 'income' | 'expense' | 'transfer'

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
interface TransactionPayload {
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

interface TransactionPagePayload {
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

function toTransaction(payload: TransactionPayload): Transaction {
  // Same keys as the JSON: only the amount converts (the `toAccount` precedent).
  return { ...payload, amount: Number(payload.amount) }
}

/** The codebase's first parameterized query key (design D10). */
export function transactionsKey(filters: TransactionFilters) {
  return ['transactions', filters] as const
}

/** Query-string projection: drops nulls and defaults so the URL stays clean. */
function toQuery(filters: TransactionFilters): Record<string, string | number> {
  const query: Record<string, string | number> = {}
  if (filters.page > 1) query.page = filters.page
  if (filters.search) query.search = filters.search
  if (filters.type && filters.type !== 'all') query.type = filters.type
  if (filters.category_id) query.category_id = filters.category_id
  if (filters.account_id) query.account_id = filters.account_id
  if (filters.currency) query.currency = filters.currency
  if (filters.month) query.month = filters.month
  if (filters.page_size !== undefined) query.page_size = filters.page_size
  return query
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: transactionsKey(filters),
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(
        Object.entries(toQuery(filters)).map(([key, value]) => [key, String(value)]),
      ).toString()
      const payload = await apiFetch<TransactionPagePayload>(
        `/transactions${params === '' ? '' : `?${params}`}`,
        { signal },
      )
      return { ...payload, items: payload.items.map(toTransaction) } satisfies TransactionPage
    },
  })
}

export async function exportTransactionsCsv(filters: TransactionFilters): Promise<void> {
  const params = new URLSearchParams(
    Object.entries(toQuery({ ...filters, page: 1, page_size: undefined })).map(([key, value]) => [
      key,
      String(value),
    ]),
  ).toString()
  const blob = await apiFetchBlob(`/transactions/export${params === '' ? '' : `?${params}`}`)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'spendwise-movimientos.csv'
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function useCreateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: TransactionInput) =>
      toTransaction(
        await apiFetch<TransactionPayload>('/transactions', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      // Every filter window, the account balances and the dashboard aggregates
      // go stale on a movement (D6).
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      // US-07: saving a movement refreshes every presented budget progress (D9).
      queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
    },
  })
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: TransactionInput }) =>
      toTransaction(
        await apiFetch<TransactionPayload>(`/transactions/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      // US-07: saving a movement refreshes every presented budget progress (D9).
      queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
    },
  })
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, scope = 'single' }: { id: string; scope?: 'single' | 'group' }) =>
      apiFetch<void>(`/transactions/${id}${scope === 'group' ? '?scope=group' : ''}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      // US-07: saving a movement refreshes every presented budget progress (D9).
      queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
    },
  })
}
