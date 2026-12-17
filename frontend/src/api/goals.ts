import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CurrencyCode } from '../lib/format'
import { apiFetch } from './client'

export type GoalStatus = 'in_progress' | 'completed' | 'overdue'
export type GoalContributionKind = 'deposit' | 'withdraw'

interface GoalPayload {
  id: string
  name: string
  target_amount: string
  current_amount: string
  remaining_amount: string
  percentage: number
  status: GoalStatus
  currency: string
  target_date: string | null
  icon_key: string
  color: string
  notes: string | null
  monthly_suggested: string | null
  contributions_count: number
}

export interface SavingsGoal {
  id: string
  name: string
  target_amount: number
  current_amount: number
  remaining_amount: number
  percentage: number
  status: GoalStatus
  currency: string
  target_date: string | null
  icon_key: string
  color: string
  notes: string | null
  monthly_suggested: number | null
  contributions_count: number
}

export interface GoalInput {
  name: string
  target_amount: string
  current_amount: string
  currency: CurrencyCode
  target_date: string | null
  icon_key: string
  color: string
  notes: string | null
}

interface GoalContributionPayload {
  id: string
  goal_id: string
  kind: GoalContributionKind
  amount: string
  contribution_date: string
  note: string | null
  created_at: string
}

export interface GoalContribution {
  id: string
  goal_id: string
  kind: GoalContributionKind
  amount: number
  contribution_date: string
  note: string | null
  created_at: string
}

export interface GoalContributionInput {
  amount: string
  kind: GoalContributionKind
  contribution_date: string | null
  note: string | null
}

interface GoalContributionResponsePayload {
  goal: GoalPayload
  contribution: GoalContributionPayload
}

export interface GoalContributionResponse {
  goal: SavingsGoal
  contribution: GoalContribution
}

function toGoal(payload: GoalPayload): SavingsGoal {
  return {
    ...payload,
    target_amount: Number(payload.target_amount),
    current_amount: Number(payload.current_amount),
    remaining_amount: Number(payload.remaining_amount),
    monthly_suggested:
      payload.monthly_suggested !== null ? Number(payload.monthly_suggested) : null,
  }
}

function toContribution(payload: GoalContributionPayload): GoalContribution {
  return {
    ...payload,
    amount: Number(payload.amount),
  }
}

export const GOALS_KEY = ['goals'] as const

export function useGoals() {
  return useQuery({
    queryKey: GOALS_KEY,
    queryFn: async ({ signal }) => (await apiFetch<GoalPayload[]>('/goals', { signal })).map(toGoal),
  })
}

export function useCreateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: GoalInput) =>
      toGoal(
        await apiFetch<GoalPayload>('/goals', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}

export function useUpdateGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: GoalInput }) =>
      toGoal(
        await apiFetch<GoalPayload>(`/goals/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}

export function useDeleteGoal() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      apiFetch<void>(`/goals/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GOALS_KEY }),
  })
}

export function useGoalContributions(goalId: string | null) {
  return useQuery({
    queryKey: ['goals', goalId, 'contributions'],
    enabled: goalId !== null,
    queryFn: async ({ signal }) =>
      (await apiFetch<GoalContributionPayload[]>(`/goals/${goalId}/contributions`, { signal })).map(
        toContribution,
      ),
  })
}

export function useAddGoalContribution() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ goalId, input }: { goalId: string; input: GoalContributionInput }) => {
      const payload = await apiFetch<GoalContributionResponsePayload>(
        `/goals/${goalId}/contributions`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      )
      return {
        goal: toGoal(payload.goal),
        contribution: toContribution(payload.contribution),
      } satisfies GoalContributionResponse
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: GOALS_KEY })
      void queryClient.invalidateQueries({
        queryKey: ['goals', variables.goalId, 'contributions'],
      })
    },
  })
}
