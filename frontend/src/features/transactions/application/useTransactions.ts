import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { TransactionFilters, TransactionInput } from '../domain/transaction.types'
import {
  createTransactionRequest,
  deleteTransactionRequest,
  exportTransactionsCsv,
  fetchTransactions,
  updateTransactionRequest,
} from '../infrastructure/transactions.api'

/** The codebase's first parameterized query key (design D10). */
export function transactionsKey(filters: TransactionFilters) {
  return [...QUERY_KEYS.transactions, filters] as const
}

function invalidateTransactionQueries(queryClient: QueryClient) {
  // Every filter window, the account balances and the dashboard aggregates go stale on a movement (D6).
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.accounts })
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
  // US-07: saving and deleting a movement refreshes every presented budget progress (D9).
  queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
}

export function useTransactions(filters: TransactionFilters) {
  return useQuery({
    queryKey: transactionsKey(filters),
    queryFn: ({ signal }) => fetchTransactions(filters, signal),
  })
}

export function useExportTransactionsCsv() {
  return useMutation({
    mutationFn: (filters: TransactionFilters) => exportTransactionsCsv(filters),
  })
}

export function useCreateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TransactionInput) => createTransactionRequest(input),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useUpdateTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: TransactionInput }) =>
      updateTransactionRequest(id, input),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}

export function useDeleteTransaction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, scope = 'single' }: { id: string; scope?: 'single' | 'group' }) =>
      deleteTransactionRequest(id, scope),
    onSuccess: () => invalidateTransactionQueries(queryClient),
  })
}
