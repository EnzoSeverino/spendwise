import { ArrowLeftRight, Pencil, Trash2 } from 'lucide-react'
import { currencyPrefix, formatARS, formatTransactionDate } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { CategoryIcon } from '@/shared/ui/atoms/CategoryIcon'
import { AccountBadge } from '@/shared/ui/molecules/AccountBadge'
import { transactionLabel } from '../domain/transaction.helpers'
import type { Transaction } from '../domain/transaction.types'

interface TransactionListTableProps {
  items: Transaction[]
  onEdit: (transaction: Transaction) => void
  onDelete: (transaction: Transaction) => void
}

function formatAmount(transaction: Transaction, hidden: boolean): string {
  const prefix = currencyPrefix(transaction.currency)
  if (hidden) return `${prefix} ${MASKED_AMOUNT}`
  if (transaction.type === 'transfer') return `${prefix} ${formatARS(transaction.amount)}`
  return `${transaction.type === 'income' ? '+' : '-'} ${prefix} ${formatARS(transaction.amount)}`
}

export function TransactionListTable({ items, onEdit, onDelete }: TransactionListTableProps) {
  const { hidden } = usePrivacy()

  return (
    <>
      {/* Six-column table at md+ (§5.6). */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[#C7C4D7]/30 bg-[#F2F3FF]/40">
              <th className="px-5 py-3.5 text-left text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Categoría
              </th>
              <th className="px-5 py-3.5 text-left text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Descripción
              </th>
              <th className="px-5 py-3.5 text-left text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Cuenta de origen
              </th>
              <th className="px-5 py-3.5 text-left text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Fecha
              </th>
              <th className="px-5 py-3.5 text-right text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Monto
              </th>
              <th className="px-5 py-3.5 text-right text-[12px] font-medium uppercase tracking-wider text-[#464554]">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#C7C4D7]/20">
            {items.map((transaction) => (
              <tr key={transaction.id} className="transition-colors hover:bg-[#F2F3FF]/30">
                <td className="px-5 py-3">
                  {transaction.category !== null ? (
                    <div className="flex items-center gap-2.5">
                      <CategoryIcon
                        iconKey={transaction.category.icon_key}
                        color={transaction.category.color}
                        size="sm"
                      />
                      <span className="text-[14px] font-medium text-[#171B26]">
                        {transaction.category.name}
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] text-[#4648D4]">
                        <ArrowLeftRight size={15} aria-hidden="true" />
                      </span>
                      <span className="text-[14px] font-medium text-[#171B26]">
                        Transferencia
                      </span>
                    </div>
                  )}
                </td>
                <td className="px-5 py-3 text-[15px] text-[#171B26]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span>{transaction.description ?? '—'}</span>
                    {transaction.installment_number !== null &&
                      transaction.installment_total !== null && (
                        <span className="rounded-full bg-[#E1E0FF] px-2 py-0.5 text-[11px] font-semibold text-[#4648D4]">
                          Cuota {transaction.installment_number}/{transaction.installment_total}
                        </span>
                      )}
                    {transaction.recurring_rule_id !== null && (
                      <span className="rounded-full bg-[#6FFBBE]/40 px-2 py-0.5 text-[11px] font-semibold text-[#006C49]">
                        Recurrente
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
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
                </td>
                <td className="px-5 py-3 text-[13px] tabular-nums text-[#464554]">
                  {formatTransactionDate(transaction.transaction_date)}
                </td>
                <td
                  className={`px-5 py-3 text-right text-[14px] font-semibold tabular-nums ${
                    !hidden && transaction.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
                  }`}
                >
                  {formatAmount(transaction, hidden)}
                </td>
                <td className="px-5 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onEdit(transaction)}
                      className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#E1E0FF]/40 hover:text-[#4648D4]"
                      title="Editar movimiento"
                      aria-label={`Editar ${transactionLabel(transaction)}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(transaction)}
                      className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                      title="Eliminar movimiento"
                      aria-label={`Eliminar ${transactionLabel(transaction)}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stacked rows below 768px (§7.2). */}
      <div className="divide-y divide-[#C7C4D7]/20 px-4 md:hidden">
        {items.map((transaction) => (
          <div key={transaction.id} className="flex items-start justify-between gap-3 py-3">
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              {transaction.category !== null ? (
                <CategoryIcon
                  iconKey={transaction.category.icon_key}
                  color={transaction.category.color}
                  size="sm"
                />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E1E0FF] text-[#4648D4]">
                  <ArrowLeftRight size={15} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[#171B26]">
                  {transaction.category?.name ?? 'Transferencia'}
                </p>
                {transaction.description !== null && (
                  <p className="mt-0.5 truncate text-sm text-[#171B26]">
                    {transaction.description}
                  </p>
                )}
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs tabular-nums text-[#464554]">
                    {formatTransactionDate(transaction.transaction_date)}
                  </span>
                  {transaction.installment_number !== null &&
                    transaction.installment_total !== null && (
                      <span className="rounded-full bg-[#E1E0FF] px-2 py-0.5 text-[10px] font-semibold text-[#4648D4]">
                        Cuota {transaction.installment_number}/{transaction.installment_total}
                      </span>
                    )}
                  {transaction.recurring_rule_id !== null && (
                    <span className="rounded-full bg-[#6FFBBE]/40 px-2 py-0.5 text-[10px] font-semibold text-[#006C49]">
                      Recurrente
                    </span>
                  )}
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
            <div className="flex shrink-0 flex-col items-end gap-1">
              <p
                className={`text-sm font-semibold tabular-nums ${
                  !hidden && transaction.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
                }`}
              >
                {formatAmount(transaction, hidden)}
              </p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(transaction)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#E1E0FF]/40 hover:text-[#4648D4]"
                  title="Editar movimiento"
                  aria-label={`Editar ${transactionLabel(transaction)}`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(transaction)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                  title="Eliminar movimiento"
                  aria-label={`Eliminar ${transactionLabel(transaction)}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
