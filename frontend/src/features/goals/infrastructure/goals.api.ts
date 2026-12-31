import { apiFetch } from '@/shared/api/client'
import {
  toContribution,
  toGoal,
  type GoalContribution,
  type GoalContributionInput,
  type GoalContributionPayload,
  type GoalContributionResponse,
  type GoalContributionResponsePayload,
  type GoalInput,
  type GoalPayload,
  type SavingsGoal,
} from '../domain/goal.types'

export async function fetchGoals(signal?: AbortSignal): Promise<SavingsGoal[]> {
  return (await apiFetch<GoalPayload[]>('/goals', { signal })).map(toGoal)
}

export async function createGoalRequest(input: GoalInput): Promise<SavingsGoal> {
  return toGoal(
    await apiFetch<GoalPayload>('/goals', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export async function updateGoalRequest(id: string, input: GoalInput): Promise<SavingsGoal> {
  return toGoal(
    await apiFetch<GoalPayload>(`/goals/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export function deleteGoalRequest(id: string): Promise<void> {
  return apiFetch<void>(`/goals/${id}`, {
    method: 'DELETE',
  })
}

export async function fetchGoalContributions(
  goalId: string,
  signal?: AbortSignal,
): Promise<GoalContribution[]> {
  return (
    await apiFetch<GoalContributionPayload[]>(`/goals/${goalId}/contributions`, { signal })
  ).map(toContribution)
}

export async function addGoalContributionRequest(
  goalId: string,
  input: GoalContributionInput,
): Promise<GoalContributionResponse> {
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
  }
}
