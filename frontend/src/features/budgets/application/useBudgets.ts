import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { BudgetInput } from '../domain/budget.types'
import {
  copyPreviousBudgetsRequest,
  createBudgetRequest,
  deleteBudgetRequest,
  fetchBudgets,
  updateBudgetRequest,
} from '../infrastructure/budgets.api'

export function useBudgets(month: string) {
  return useQuery({
    queryKey: [...QUERY_KEYS.budgets, month] as const,
    queryFn: ({ signal }) => fetchBudgets(month, signal),
  })
}

export function useCreateBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: BudgetInput) => createBudgetRequest(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
    },
  })
}

export function useUpdateBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: BudgetInput }) =>
      updateBudgetRequest(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
    },
  })
}

export function useDeleteBudget() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteBudgetRequest(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
    },
  })
}

export function useCopyPreviousBudgets() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (month: string) => copyPreviousBudgetsRequest(month),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
    },
  })
}
