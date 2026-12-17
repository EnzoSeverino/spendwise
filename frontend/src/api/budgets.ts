import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CurrencyCode } from '../lib/format'
import { apiFetch } from './client'

export type BudgetStatus = 'ok' | 'warning' | 'exceeded'

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
interface BudgetPayload {
  id: string
  month: string
  category: { id: string; name: string; color: string; icon_key: string; is_active: boolean }
  limit_amount: string
  spent_amount: string
  percentage: number
  status: BudgetStatus
  currency: string
}

/**
 * Public interface: the API's JSON contract with snake_case keys — the
 * `Account`/`Category` module convention — and amounts as numbers.
 */
export interface Budget {
  id: string
  /** Calendar month as `YYYY-MM`. */
  month: string
  category: { id: string; name: string; color: string; icon_key: string; is_active: boolean }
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

export interface BudgetCopyResult {
  created: Budget[]
  skipped: number
}

interface BudgetCopyPayload {
  created: BudgetPayload[]
  skipped: number
}

function toBudget(payload: BudgetPayload): Budget {
  // Same keys as the JSON: only the amounts convert (the `toTransaction` precedent).
  return {
    ...payload,
    limit_amount: Number(payload.limit_amount),
    spent_amount: Number(payload.spent_amount),
  }
}

export const BUDGETS_KEY = ['budgets'] as const

export function useBudgets(month: string) {
  return useQuery({
    queryKey: ['budgets', month],
    queryFn: async ({ signal }) =>
      (await apiFetch<BudgetPayload[]>(`/budgets?month=${month}`, { signal })).map(toBudget),
  })
}

export function useCreateBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: BudgetInput) =>
      toBudget(
        await apiFetch<BudgetPayload>('/budgets', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    // The prefix key covers every month (the accounts-key granularity).
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useUpdateBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: BudgetInput }) =>
      toBudget(
        await apiFetch<BudgetPayload>(`/budgets/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useDeleteBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => apiFetch<void>(`/budgets/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useCopyPreviousBudgets() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (month: string): Promise<BudgetCopyResult> => {
      const payload = await apiFetch<BudgetCopyPayload>('/budgets/copy-previous', {
        method: 'POST',
        body: JSON.stringify({ month }),
      })
      return {
        created: payload.created.map(toBudget),
        skipped: payload.skipped,
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}
