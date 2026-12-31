import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { RecurringRuleInput } from '../domain/recurring.types'
import {
  createRecurringRuleRequest,
  deleteRecurringRuleRequest,
  fetchRecurringRules,
  materializeRecurringRequest,
  runRecurringRuleRequest,
  toggleRecurringRuleRequest,
  updateRecurringRuleRequest,
} from '../infrastructure/recurring.api'

function invalidateFinancialQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring })
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.accounts })
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.budgets })
  void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
}

export function useRecurringRules() {
  return useQuery({
    queryKey: QUERY_KEYS.recurring,
    queryFn: ({ signal }) => fetchRecurringRules(signal),
  })
}

export function useCreateRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: RecurringRuleInput) => createRecurringRuleRequest(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring }),
  })
}

export function useUpdateRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: RecurringRuleInput }) =>
      updateRecurringRuleRequest(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring }),
  })
}

export function useToggleRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => toggleRecurringRuleRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring }),
  })
}

export function useDeleteRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteRecurringRuleRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring }),
  })
}

export function useMaterializeRecurring() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => materializeRecurringRequest(),
    onSuccess: () => invalidateFinancialQueries(queryClient),
  })
}

export function useRunRecurringRule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => runRecurringRuleRequest(id),
    onSuccess: () => invalidateFinancialQueries(queryClient),
  })
}
