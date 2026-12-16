import { Link } from 'react-router-dom'
import { ApiError } from '../api/client'
import { useTransactions } from '../api/transactions'
import { AccountBadge } from './AccountBadge'
import { CategoryIcon } from './CategoryIcon'
import { formatARS, formatTransactionDate } from '../lib/format'

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

interface LatestTransactionsProps {
  /** Calendar month as `YYYY-MM`. */
  month: string
}

/** DESIGN.md §5.6 compact list variant of `TransactionRow` (top 5 of the month). */
export function LatestTransactions({ month }: LatestTransactionsProps) {
  const transactions = useTransactions({
    page: 1,
    search: '',
    type: 'all',
    category_id: null,
    account_id: null,
    month,
    page_size: 5,
  })
  const items = transactions.data?.items ?? []

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#171B26]">Últimas Transacciones</h2>
        <Link
          to="/transactions"
          className="text-[14px] font-semibold text-[#4648D4] hover:underline"
        >
          Ver todas
        </Link>
      </div>

      {transactions.isLoading && (
        <p className="mt-4 text-sm text-[#464554]">Cargando movimientos…</p>
      )}
      {transactions.isError && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {errorMessage(transactions.error)}
        </p>
      )}

      {transactions.data !== undefined && items.length === 0 && (
        <p className="mt-4 text-sm text-[#464554]">No hay movimientos en este mes.</p>
      )}

      {items.length > 0 && (
        <div className="mt-2 divide-y divide-[#C7C4D7]/30">
          {items.map((transaction) => (
            <div key={transaction.id} className="flex items-center justify-between gap-3 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <CategoryIcon
                  iconKey={transaction.category.icon_key}
                  color={transaction.category.color}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-[#171B26]">
                    {transaction.description ?? '—'}
                  </p>
                  <p className="text-[13px] tabular-nums text-[#464554]">
                    {formatTransactionDate(transaction.transaction_date)}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <AccountBadge name={transaction.account.name} iconKey={transaction.account.icon_key} />
                <p
                  className={`w-28 text-right text-[14px] font-semibold tabular-nums ${
                    transaction.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
                  }`}
                >
                  {transaction.type === 'income' ? '+' : '-'} $ {formatARS(transaction.amount)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
