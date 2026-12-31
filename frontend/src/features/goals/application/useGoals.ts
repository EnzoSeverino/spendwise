import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { GoalContributionInput, GoalInput } from '../domain/goal.types'
import {
  addGoalContributionRequest,
  createGoalRequest,
  deleteGoalRequest,
  fetchGoalContributions,
  fetchGoals,
  updateGoalRequest,
} from '../infrastructure/goals.api'

export function useGoals() {
  return useQuery({
    queryKey: QUERY_KEYS.goals,
    queryFn: ({ signal }) => fetchGoals(signal),
  })
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: GoalInput) => createGoalRequest(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.goals }),
  })
}

export function useUpdateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: GoalInput }) =>
      updateGoalRequest(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.goals }),
  })
}

export function useDeleteGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteGoalRequest(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.goals }),
  })
}

export function useGoalContributions(goalId: string | null) {
  return useQuery({
    queryKey: [...QUERY_KEYS.goals, goalId, 'contributions'] as const,
    enabled: goalId !== null,
    queryFn: ({ signal }) => fetchGoalContributions(goalId!, signal),
  })
}

export function useAddGoalContribution() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ goalId, input }: { goalId: string; input: GoalContributionInput }) =>
      addGoalContributionRequest(goalId, input),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.goals })
      void queryClient.invalidateQueries({
        queryKey: [...QUERY_KEYS.goals, variables.goalId, 'contributions'],
      })
    },
  })
}
