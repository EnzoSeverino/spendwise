import { apiFetch } from '@/shared/api/client'
import {
  toRecurringRule,
  type RecurringMaterializeResult,
  type RecurringRule,
  type RecurringRuleInput,
  type RecurringRulePayload,
} from '../domain/recurring.types'

export async function fetchRecurringRules(signal?: AbortSignal): Promise<RecurringRule[]> {
  return (await apiFetch<RecurringRulePayload[]>('/recurring', { signal })).map(toRecurringRule)
}

export async function createRecurringRuleRequest(
  input: RecurringRuleInput,
): Promise<RecurringRule> {
  return toRecurringRule(
    await apiFetch<RecurringRulePayload>('/recurring', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export async function updateRecurringRuleRequest(
  id: string,
  input: RecurringRuleInput,
): Promise<RecurringRule> {
  return toRecurringRule(
    await apiFetch<RecurringRulePayload>(`/recurring/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export async function toggleRecurringRuleRequest(id: string): Promise<RecurringRule> {
  return toRecurringRule(
    await apiFetch<RecurringRulePayload>(`/recurring/${id}/toggle`, {
      method: 'PATCH',
    }),
  )
}

export function deleteRecurringRuleRequest(id: string): Promise<void> {
  return apiFetch<void>(`/recurring/${id}`, {
    method: 'DELETE',
  })
}

export function materializeRecurringRequest(): Promise<RecurringMaterializeResult> {
  return apiFetch<RecurringMaterializeResult>('/recurring/materialize', {
    method: 'POST',
  })
}

export function runRecurringRuleRequest(id: string): Promise<unknown> {
  return apiFetch<unknown>(`/recurring/${id}/run`, {
    method: 'POST',
  })
}
