import { apiFetch } from '@/shared/api/client'
import { toAccount, type Account, type AccountInput, type AccountPayload } from '../domain/account.types'

export async function fetchAccounts(signal?: AbortSignal): Promise<Account[]> {
  return (await apiFetch<AccountPayload[]>('/accounts', { signal })).map(toAccount)
}

export async function createAccountRequest(input: AccountInput): Promise<Account> {
  return toAccount(
    await apiFetch<AccountPayload>('/accounts', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  )
}

export async function updateAccountRequest(id: string, input: AccountInput): Promise<Account> {
  return toAccount(
    await apiFetch<AccountPayload>(`/accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteAccountRequest(id: string): Promise<Account | null> {
  const payload = await apiFetch<AccountPayload | undefined>(`/accounts/${id}`, {
    method: 'DELETE',
  })
  return payload !== undefined ? toAccount(payload) : null
}
