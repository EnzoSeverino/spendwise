import type { CurrencyCode } from '@/shared/lib/format'

export type AccountType = 'cash' | 'bank' | 'wallet' | 'card'

/** JSON shape of the API: amounts are two-decimal strings (design D2). */
export interface AccountPayload {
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

export const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'wallet', 'card']

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Caja física',
  bank: 'Cuenta bancaria',
  wallet: 'Billetera virtual',
  card: 'Tarjeta',
}

export function toAccount(payload: AccountPayload): Account {
  return {
    ...payload,
    initial_balance: Number(payload.initial_balance),
    current_balance: Number(payload.current_balance),
  }
}
