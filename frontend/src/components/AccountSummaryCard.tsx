import type { ReactNode } from 'react'
import { type Account, type AccountType } from '../api/accounts'
import { EntityLogo } from './EntityLogo'
import { formatARS } from '../lib/format'

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Caja física',
  bank: 'Cuenta bancaria',
  wallet: 'Billetera virtual',
  card: 'Tarjeta',
}

interface AccountSummaryCardProps {
  account: Account
  onSelect?: (account: Account) => void
  /** Trailing header slot (e.g. the edit/delete actions on the Cuentas screen). */
  children?: ReactNode
}

/** Shared account card (DESIGN.md §5.3): identity, type, and current balance. */
export function AccountSummaryCard({ account, onSelect, children }: AccountSummaryCardProps) {
  return (
    <article
      onClick={onSelect !== undefined ? () => onSelect(account) : undefined}
      className={`rounded-xl border border-[#C7C4D7]/40 bg-white p-4 shadow-sm ${
        onSelect !== undefined ? 'cursor-pointer hover:border-[#4648D4]' : ''
      }`}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
          <EntityLogo iconKey={account.icon_key} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-[#171B26]">{account.name}</p>
          <p className="text-xs text-[#464554]">{ACCOUNT_TYPE_LABELS[account.type]}</p>
        </div>
        {children}
      </div>
      <p className="mt-3 whitespace-nowrap font-display text-2xl font-bold tabular-nums text-[#171B26]">
        $ {formatARS(account.current_balance)}
      </p>
    </article>
  )
}
