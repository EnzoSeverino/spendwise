import { apiFetch } from '@/shared/api/client'
import {
  toBudget,
  type Budget,
  type BudgetCopyPayload,
  type BudgetCopyResult,
  type BudgetInput,
  type BudgetPayload,
} from '../domain/budget.types'

export async function fetchBudgets(month: string, signal?: AbortSignal): Promise<Budget[]> {
  return (await apiFetch<BudgetPayload[]>(`/budgets?month=${month}`, { signal })).map(toBudget)
}

export async function createBudgetRequest(input: BudgetInput): Promise<Budget> {
  return toBudget(
    await apiFetch<BudgetPayload>('/budgets', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export async function updateBudgetRequest(id: string, input: BudgetInput): Promise<Budget> {
  return toBudget(
    await apiFetch<BudgetPayload>(`/budgets/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export function deleteBudgetRequest(id: string): Promise<void> {
  return apiFetch<void>(`/budgets/${id}`, { method: 'DELETE' })
}

export async function copyPreviousBudgetsRequest(month: string): Promise<BudgetCopyResult> {
  const payload = await apiFetch<BudgetCopyPayload>('/budgets/copy-previous', {
    method: 'POST',
    body: JSON.stringify({ month }),
  })
  return {
    created: payload.created.map(toBudget),
    skipped: payload.skipped,
  }
}
