import type { KeyboardEvent, ReactNode } from 'react'
import { type Account, type AccountType } from '../api/accounts'
import { EntityLogo } from './EntityLogo'
import { currencyPrefix, formatMoney } from '../lib/format'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Caja física',
  bank: 'Cuenta bancaria',
  wallet: 'Billetera virtual',
  card: 'Tarjeta',
}

interface AccountSummaryCardProps {
  account: Account
  selected?: boolean
  onSelect?: (account: Account) => void
  /** Trailing header slot (e.g. the edit/delete actions on the Cuentas screen). */
  children?: ReactNode
}

/** Shared account card (DESIGN.md §5.3): identity, type, and current balance. */
export function AccountSummaryCard({
  account,
  selected = false,
  onSelect,
  children,
}: AccountSummaryCardProps) {
  const { hidden } = usePrivacy()
  const negative = account.current_balance < 0
  const selectable = onSelect !== undefined

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!selectable) return
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onSelect(account)
    }
  }

  return (
    <article
      onClick={selectable ? () => onSelect(account) : undefined}
      onKeyDown={selectable ? handleKeyDown : undefined}
      role={selectable ? 'button' : undefined}
      tabIndex={selectable ? 0 : undefined}
      aria-pressed={selectable ? selected : undefined}
      className={`rounded-xl border bg-white p-4 shadow-sm transition-colors ${
        selected
          ? 'border-[#4648D4] ring-2 ring-[#4648D4]/15'
          : 'border-[#C7C4D7]/40'
      } ${selectable ? 'cursor-pointer hover:border-[#4648D4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]' : ''}`}
    >
      <div className="flex items-start gap-2.5">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
          <EntityLogo iconKey={account.icon_key} size={26} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-semibold text-[#171B26]">{account.name}</p>
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                account.currency === 'USD'
                  ? 'bg-[#6FFBBE]/50 text-[#006C49]'
                  : 'bg-[#EBEDFC] text-[#464554]'
              }`}
            >
              {account.currency}
            </span>
          </div>
          <p className="text-xs text-[#464554]">{ACCOUNT_TYPE_LABELS[account.type]}</p>
        </div>
        {children}
      </div>
      <p
        className={`mt-3 whitespace-nowrap font-display text-2xl font-bold tabular-nums ${
          !hidden && negative ? 'text-[#BA1A1A]' : 'text-[#171B26]'
        }`}
      >
        {hidden
          ? `${currencyPrefix(account.currency)} ${MASKED_AMOUNT}`
          : `${negative ? '- ' : ''}${formatMoney(Math.abs(account.current_balance), account.currency)}`}
      </p>
    </article>
  )
}
