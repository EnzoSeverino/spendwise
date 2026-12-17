import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ACCOUNTS_KEY } from './accounts'
import { BUDGETS_KEY } from './budgets'
import type { CategoryType } from './categories'
import { apiFetch } from './client'

export type RecurringFrequency = 'weekly' | 'biweekly' | 'monthly' | 'yearly'
export type RecurringType = 'expense' | 'income'

interface RecurringRulePayload {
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

function toRule(payload: RecurringRulePayload): RecurringRule {
  return {
    ...payload,
    amount: Number(payload.amount),
    monthly_equivalent: Number(payload.monthly_equivalent),
  }
}

export const RECURRING_KEY = ['recurring'] as const

function invalidateFinancialQueries(queryClient: ReturnType<typeof useQueryClient>) {
  void queryClient.invalidateQueries({ queryKey: RECURRING_KEY })
  void queryClient.invalidateQueries({ queryKey: ['transactions'] })
  void queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
  void queryClient.invalidateQueries({ queryKey: BUDGETS_KEY })
  void queryClient.invalidateQueries({ queryKey: ['dashboard'] })
}

export function useRecurringRules() {
  return useQuery({
    queryKey: RECURRING_KEY,
    queryFn: async ({ signal }) =>
      (await apiFetch<RecurringRulePayload[]>('/recurring', { signal })).map(toRule),
  })
}

export function useCreateRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: RecurringRuleInput) =>
      toRule(
        await apiFetch<RecurringRulePayload>('/recurring', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RECURRING_KEY }),
  })
}

export function useUpdateRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: RecurringRuleInput }) =>
      toRule(
        await apiFetch<RecurringRulePayload>(`/recurring/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RECURRING_KEY }),
  })
}

export function useToggleRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      toRule(
        await apiFetch<RecurringRulePayload>(`/recurring/${id}/toggle`, {
          method: 'PATCH',
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RECURRING_KEY }),
  })
}

export function useDeleteRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      apiFetch<void>(`/recurring/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RECURRING_KEY }),
  })
}

export function useMaterializeRecurring() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      apiFetch<RecurringMaterializeResult>('/recurring/materialize', {
        method: 'POST',
      }),
    onSuccess: () => invalidateFinancialQueries(queryClient),
  })
}

export function useRunRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<unknown>(`/recurring/${id}/run`, {
        method: 'POST',
      }),
    onSuccess: () => invalidateFinancialQueries(queryClient),
  })
}
