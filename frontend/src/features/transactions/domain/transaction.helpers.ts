import type { Transaction, TransactionFilters, TransactionType } from './transaction.types'

export const TYPE_OPTIONS: { value: 'all' | TransactionType; label: string }[] = [
  { value: 'all', label: 'Tipo: Todos' },
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Transferencia' },
]

export const INITIAL_FILTERS: TransactionFilters = {
  page: 1,
  search: '',
  type: 'all',
  category_id: null,
  account_id: null,
  currency: null,
  month: null,
}

export const INSTALLMENT_PRESETS = [1, 3, 6, 12, 18]

export function transactionLabel(transaction: Transaction): string {
  return transaction.description ?? transaction.category?.name ?? 'Transferencia'
}

export function paginationItems(
  current: number,
  total: number,
): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1)
  }
  const items: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) items.push('ellipsis-left')
  for (let pageNumber = start; pageNumber <= end; pageNumber += 1) {
    items.push(pageNumber)
  }
  if (end < total - 1) items.push('ellipsis-right')
  items.push(total)
  return items
}

export function todayISO(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`
}
