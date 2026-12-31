import { ArrowLeftRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTransactions } from '@/features/transactions/application/useTransactions'
import { errorMessage } from '@/shared/lib/errors'
import { currencyPrefix, formatARS, formatTransactionDate, type CurrencyCode } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { CategoryIcon } from '@/shared/ui/atoms/CategoryIcon'
import { AccountBadge } from '@/shared/ui/molecules/AccountBadge'

interface LatestTransactionsProps {
  month: string
  currency?: CurrencyCode
}

/** DESIGN.md §5.6 compact list variant of `TransactionRow` (top 5 of the month). */
export function LatestTransactions({ month, currency = 'ARS' }: LatestTransactionsProps) {
  const { hidden } = usePrivacy()
  const transactions = useTransactions({
    page: 1,
    search: '',
    type: 'all',
    category_id: null,
    account_id: null,
    currency,
    month,
    page_size: 5,
  })
  const items = transactions.data?.items ?? []

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-[#171B26]">Últimas Transacciones</h2>
        <Link
          to="/transactions"
          className="text-[14px] font-semibold text-[#4648D4] hover:underline"
        >
          Ver todas
        </Link>
      </div>

      {transactions.isLoading && (
        <div className="mt-4 space-y-3 animate-pulse" aria-busy="true" aria-label="Cargando movimientos">
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center justify-between gap-3 py-2">
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-full bg-[#EBEDFC]" />
                <div className="space-y-1.5">
                  <div className="h-4 w-32 rounded bg-[#EBEDFC]" />
                  <div className="h-3 w-20 rounded bg-[#EBEDFC]" />
                </div>
              </div>
              <div className="h-4 w-20 rounded bg-[#EBEDFC]" />
            </div>
          ))}
        </div>
      )}
      {transactions.isError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          <span>{errorMessage(transactions.error)}</span>
          <button
            type="button"
            onClick={() => transactions.refetch()}
            className="shrink-0 font-semibold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {transactions.data !== undefined && items.length === 0 && (
        <p className="mt-4 text-sm text-[#464554]">No hay movimientos en este mes.</p>
      )}

      {items.length > 0 && (
        <div className="mt-2 divide-y divide-[#C7C4D7]/30">
          {items.map((transaction) => (
            <div
              key={transaction.id}
              className="flex items-start justify-between gap-3 py-3 sm:items-center"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                {transaction.category !== null ? (
                  <CategoryIcon
                    iconKey={transaction.category.icon_key}
                    color={transaction.category.color}
                    size="md"
                  />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] text-[#4648D4]">
                    <ArrowLeftRight size={18} aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold text-[#171B26]">
                    {transaction.description ??
                      (transaction.type === 'transfer' ? 'Transferencia' : '—')}
                  </p>
                  <p className="whitespace-nowrap text-[13px] tabular-nums text-[#464554]">
                    {formatTransactionDate(transaction.transaction_date)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                    <AccountBadge
                      name={transaction.account.name}
                      iconKey={transaction.account.icon_key}
                    />
                    {transaction.destination_account !== null && (
                      <>
                        <span aria-hidden="true" className="text-xs text-[#464554]">
                          →
                        </span>
                        <AccountBadge
                          name={transaction.destination_account.name}
                          iconKey={transaction.destination_account.icon_key}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="hidden sm:flex sm:items-center sm:gap-1.5">
                  <AccountBadge
                    name={transaction.account.name}
                    iconKey={transaction.account.icon_key}
                  />
                  {transaction.destination_account !== null && (
                    <>
                      <span aria-hidden="true" className="text-xs text-[#464554]">
                        →
                      </span>
                      <AccountBadge
                        name={transaction.destination_account.name}
                        iconKey={transaction.destination_account.icon_key}
                      />
                    </>
                  )}
                </div>
                <p
                  className={`whitespace-nowrap text-right text-[14px] font-semibold tabular-nums sm:w-28 ${
                    !hidden && transaction.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
                  }`}
                >
                  {hidden
                    ? `${currencyPrefix(transaction.currency)} ${MASKED_AMOUNT}`
                    : transaction.type === 'transfer'
                      ? `${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`
                      : `${transaction.type === 'income' ? '+' : '-'} ${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
