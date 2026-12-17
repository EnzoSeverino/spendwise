import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { CurrencyCode } from '../lib/format'
import { apiFetch } from './client'

export type AccountType = 'cash' | 'bank' | 'wallet' | 'card'

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
interface AccountPayload {
  id: string
  name: string
  type: AccountType
  icon_key: string
  initial_balance: string
  current_balance: string
  currency: CurrencyCode
  is_active: boolean
}

export interface Account {
  id: string
  name: string
  type: AccountType
  icon_key: string
  initial_balance: number
  current_balance: number
  currency: CurrencyCode
  is_active: boolean
}

export interface AccountInput {
  name: string
  type: AccountType
  icon_key: string
  /** Raw decimal string exactly as the user typed it (the API wants strings). */
  initial_balance: string
  currency: CurrencyCode
}

function toAccount(payload: AccountPayload): Account {
  return {
    ...payload,
    initial_balance: Number(payload.initial_balance),
    current_balance: Number(payload.current_balance),
  }
}

export const ACCOUNTS_KEY = ['accounts'] as const

export function useAccounts() {
  return useQuery({
    queryKey: ACCOUNTS_KEY,
    queryFn: async ({ signal }) =>
      (await apiFetch<AccountPayload[]>('/accounts', { signal })).map(toAccount),
  })
}

export function useCreateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (input: AccountInput) =>
      toAccount(
        await apiFetch<AccountPayload>('/accounts', {
          method: 'POST',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
    },
  })
}

export function useUpdateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, input }: { id: string; input: AccountInput }) =>
      toAccount(
        await apiFetch<AccountPayload>(`/accounts/${id}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['recurring'] })
    },
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    // D8: 204 deletes physically (null); 200 archives because of its movements
    // and returns the archived account.
    mutationFn: async (id: string): Promise<Account | null> => {
      const payload = await apiFetch<AccountPayload | undefined>(`/accounts/${id}`, {
        method: 'DELETE',
      })
      return payload !== undefined ? toAccount(payload) : null
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ACCOUNTS_KEY })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
      queryClient.invalidateQueries({ queryKey: ['transactions'] })
      queryClient.invalidateQueries({ queryKey: ['recurring'] })
    },
  })
}
