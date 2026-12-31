import { apiFetch, apiFetchBlob } from '@/shared/api/client'
import {
  toTransaction,
  type Transaction,
  type TransactionFilters,
  type TransactionInput,
  type TransactionPage,
  type TransactionPagePayload,
  type TransactionPayload,
} from '../domain/transaction.types'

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

export async function fetchTransactions(
  filters: TransactionFilters,
  signal?: AbortSignal,
): Promise<TransactionPage> {
  const params = new URLSearchParams(
    Object.entries(toQuery(filters)).map(([key, value]) => [key, String(value)]),
  ).toString()
  const payload = await apiFetch<TransactionPagePayload>(
    `/transactions${params === '' ? '' : `?${params}`}`,
    { signal },
  )
  return { ...payload, items: payload.items.map(toTransaction) }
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

export async function createTransactionRequest(input: TransactionInput): Promise<Transaction> {
  return toTransaction(
    await apiFetch<TransactionPayload>('/transactions', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export async function updateTransactionRequest(
  id: string,
  input: TransactionInput,
): Promise<Transaction> {
  return toTransaction(
    await apiFetch<TransactionPayload>(`/transactions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export function deleteTransactionRequest(
  id: string,
  scope: 'single' | 'group' = 'single',
): Promise<void> {
  return apiFetch<void>(`/transactions/${id}${scope === 'group' ? '?scope=group' : ''}`, {
    method: 'DELETE',
  })
}
