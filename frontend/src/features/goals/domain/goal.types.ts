import type { CurrencyCode } from '@/shared/lib/format'

export type GoalStatus = 'in_progress' | 'completed' | 'overdue'
export type GoalContributionKind = 'deposit' | 'withdraw'
export type GoalFilter = 'all' | 'active' | 'completed'

export interface GoalPayload {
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

export interface GoalContributionPayload {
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

export interface GoalContributionResponsePayload {
  goal: GoalPayload
  contribution: GoalContributionPayload
}

export interface GoalContributionResponse {
  goal: SavingsGoal
  contribution: GoalContribution
}

export const GOAL_STATUS_BADGES: Record<GoalStatus, { label: string; className: string }> = {
  in_progress: {
    label: 'En progreso',
    className: 'bg-[#E1E0FF]/70 text-[#4648D4]',
  },
  completed: {
    label: 'Completada',
    className: 'bg-[#6FFBBE]/50 text-[#006C49]',
  },
  overdue: {
    label: 'Vencida',
    className: 'bg-[#FFDAD6] text-[#BA1A1A]',
  },
}

export function toGoal(payload: GoalPayload): SavingsGoal {
  return {
    ...payload,
    target_amount: Number(payload.target_amount),
    current_amount: Number(payload.current_amount),
    remaining_amount: Number(payload.remaining_amount),
    monthly_suggested:
      payload.monthly_suggested !== null ? Number(payload.monthly_suggested) : null,
  }
}

export function toContribution(payload: GoalContributionPayload): GoalContribution {
  return {
    ...payload,
    amount: Number(payload.amount),
  }
}
