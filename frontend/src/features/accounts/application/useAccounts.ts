import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QUERY_KEYS } from '@/shared/api/queryKeys'
import type { AccountInput } from '../domain/account.types'
import {
  createAccountRequest,
  deleteAccountRequest,
  fetchAccounts,
  updateAccountRequest,
} from '../infrastructure/accounts.api'

export function useAccounts() {
  return useQuery({
    queryKey: QUERY_KEYS.accounts,
    queryFn: ({ signal }) => fetchAccounts(signal),
  })
}

export function useCreateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: AccountInput) => createAccountRequest(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.accounts })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
    },
  })
}

export function useUpdateAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: AccountInput }) =>
      updateAccountRequest(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.accounts })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring })
    },
  })
}

export function useDeleteAccount() {
  const queryClient = useQueryClient()
  return useMutation({
    // D8: 204 deletes physically (null); 200 archives because of its movements
    // and returns the archived account.
    mutationFn: (id: string) => deleteAccountRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.accounts })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.dashboard })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.transactions })
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.recurring })
    },
  })
}
