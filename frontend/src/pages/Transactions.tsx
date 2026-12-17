import { useMutation } from '@tanstack/react-query'
import { ArrowLeftRight, Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAccounts } from '../api/accounts'
import { useCategories, type CategoryType } from '../api/categories'
import {
  exportTransactionsCsv,
  useCreateTransaction,
  useDeleteTransaction,
  useTransactions,
  useUpdateTransaction,
  type Transaction,
  type TransactionFilters,
  type TransactionInput,
  type TransactionType,
} from '../api/transactions'
import { useAuth } from '../auth/store'
import { AccountBadge } from '../components/AccountBadge'
import { AccountSummaryCard } from '../components/AccountSummaryCard'
import { CategoryIcon } from '../components/CategoryIcon'
import { DemoNotice } from '../components/DemoNotice'
import { EntityLogo } from '../components/EntityLogo'
import { Modal } from '../components/Modal'
import { errorMessage } from '../lib/errors'
import {
  currencyInputLabel,
  currencyPrefix,
  formatARS,
  formatTransactionDate,
  type CurrencyCode,
} from '../lib/format'
import { monthOptions } from '../lib/months'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

const TYPE_OPTIONS: { value: 'all' | TransactionType; label: string }[] = [
  { value: 'all', label: 'Tipo: Todos' },
  { value: 'expense', label: 'Gasto' },
  { value: 'income', label: 'Ingreso' },
  { value: 'transfer', label: 'Transferencia' },
]

function transactionLabel(transaction: Transaction): string {
  return transaction.description ?? transaction.category?.name ?? 'Transferencia'
}

function paginationItems(current: number, total: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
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

const INITIAL_FILTERS: TransactionFilters = {
  page: 1,
  search: '',
  type: 'all',
  category_id: null,
  account_id: null,
  currency: null,
  month: null,
}

function todayISO(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate(),
  ).padStart(2, '0')}`
}

const FIELD_CLASSES =
  'w-full rounded-lg border border-[#C7C4D7]/50 bg-white text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15'
const SELECT_CLASSES = `${FIELD_CLASSES} py-3 md:py-2 pl-3 pr-9`

interface FormCategoryOption {
  id: string
  name: string
  type: CategoryType
  isArchived?: boolean
}

interface FormAccountOption {
  id: string
  name: string
  icon_key: string
  currency: CurrencyCode
  isArchived?: boolean
}

const INSTALLMENT_PRESETS = [1, 3, 6, 12, 18]

interface TransactionFormProps {
  title: string
  initial: TransactionInput
  categories: FormCategoryOption[]
  accounts: FormAccountOption[]
  submitLabel: string
  allowInstallments: boolean
  isPending: boolean
  /** D11: demo sessions explore the form but never submit. */
  isDemo: boolean
  error: string | null
  onSubmit: (input: TransactionInput) => void
  onClose: () => void
}

function TransactionForm({
  title,
  initial,
  categories,
  accounts,
  submitLabel,
  allowInstallments,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: TransactionFormProps) {
  // US-07: the type toggle drives which categories (or transfer accounts) are offered.
  const [type, setType] = useState<TransactionType>(initial.type)
  const [categoryId, setCategoryId] = useState(initial.category_id ?? '')
  const [accountId, setAccountId] = useState(initial.account_id)
  const [destinationAccountId, setDestinationAccountId] = useState(
    initial.destination_account_id ?? '',
  )
  const [amount, setAmount] = useState(initial.amount)
  const [transactionDate, setTransactionDate] = useState(initial.transaction_date)
  const [description, setDescription] = useState(initial.description ?? '')
  const [installments, setInstallments] = useState(1)
  const [amountIsTotal, setAmountIsTotal] = useState(true)
  const [localError, setLocalError] = useState<string | null>(null)

  const isTransfer = type === 'transfer'
  const typeCategories = categories.filter((category) => category.type === type)
  const effectiveCategoryId = typeCategories.some((category) => category.id === categoryId)
    ? categoryId
    : (typeCategories[0]?.id ?? '')
  const effectiveAccountId = accounts.some((account) => account.id === accountId)
    ? accountId
    : (accounts[0]?.id ?? '')
  const selectedAccount = accounts.find((account) => account.id === effectiveAccountId)
  const accountCurrency: CurrencyCode = selectedAccount?.currency ?? 'ARS'
  const destinationOptions = accounts.filter(
    (account) => account.id !== effectiveAccountId && account.currency === accountCurrency,
  )
  const effectiveDestinationAccountId = destinationOptions.some(
    (account) => account.id === destinationAccountId,
  )
    ? destinationAccountId
    : (destinationOptions[0]?.id ?? '')
  const selectedDestinationAccount = destinationOptions.find(
    (account) => account.id === effectiveDestinationAccountId,
  )

  const handleType = (next: TransactionType) => {
    setType(next)
    if (next !== 'transfer') {
      const options = categories.filter((category) => category.type === next)
      if (!options.some((category) => category.id === categoryId)) {
        setCategoryId(options[0]?.id ?? '')
      }
    }
    setLocalError(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // D11: the demo submit path is a no-op — not even Enter can fire a request.
    if (isDemo) return
    if (isTransfer) {
      if (destinationOptions.length === 0) {
        setLocalError(
          `Necesitás otra cuenta activa en ${accountCurrency} para transferir entre la misma moneda`,
        )
        return
      }
      if (!effectiveAccountId || !effectiveDestinationAccountId) {
        setLocalError('Seleccioná la cuenta de origen y destino')
        return
      }
      if (effectiveAccountId === effectiveDestinationAccountId) {
        setLocalError('La cuenta de origen y destino deben ser distintas')
        return
      }
    } else if (!effectiveAccountId || !effectiveCategoryId) {
      setLocalError('Seleccioná una cuenta y una categoría válidas')
      return
    }
    if (!(Number(amount) > 0)) {
      setLocalError('El monto debe ser mayor a cero')
      return
    }
    const useInstallments = allowInstallments && type === 'expense' && installments > 1
    if (
      useInstallments &&
      (!Number.isInteger(installments) || installments < 2 || installments > 60)
    ) {
      setLocalError('La cantidad de cuotas debe estar entre 2 y 60')
      return
    }
    if (useInstallments && amountIsTotal && Number(amount) / installments < 0.01) {
      setLocalError('El monto por cuota debe ser mayor a cero')
      return
    }
    setLocalError(null)
    onSubmit({
      type,
      amount,
      transaction_date: transactionDate,
      account_id: effectiveAccountId,
      category_id: isTransfer ? null : effectiveCategoryId,
      destination_account_id: isTransfer ? effectiveDestinationAccountId : null,
      description: description === '' ? null : description,
      ...(useInstallments ? { installments, amount_is_total: amountIsTotal } : {}),
    })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <DemoNotice />
        {(localError ?? error) !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {localError ?? error}
          </p>
        )}

        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Tipo</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {(['expense', 'income', 'transfer'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleType(option)}
                aria-pressed={type === option}
                className={`rounded-lg border px-2.5 py-3 md:py-2 text-sm font-semibold ${
                  type === option
                    ? 'border-[#4648D4] bg-[#E1E0FF] text-[#2F2EBE]'
                    : 'border-slate-200 bg-white text-[#464554] hover:border-[#4648D4]'
                }`}
              >
                {option === 'expense' ? 'Gasto' : option === 'income' ? 'Ingreso' : 'Transferencia'}
              </button>
            ))}
          </div>
        </fieldset>

        {!isTransfer && (
          <div>
            <label htmlFor="transaction-category" className="block text-sm font-medium text-slate-700">
              Categoría
            </label>
            <select
              id="transaction-category"
              required
              value={effectiveCategoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={`mt-1 ${SELECT_CLASSES}`}
            >
              {typeCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.isArchived ? `${category.name} (archivada)` : category.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="transaction-account" className="block text-sm font-medium text-slate-700">
            {isTransfer ? 'Cuenta origen' : 'Cuenta'}
          </label>
          <div className="sw-field-group mt-1 flex items-center gap-2 rounded-lg border border-[#C7C4D7]/50 bg-white pr-3 focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
              {/* Native <option> cannot host SVGs: the logo renders beside the select. */}
              <EntityLogo iconKey={selectedAccount?.icon_key ?? 'cash'} size={22} />
            </span>
            <select
              id="transaction-account"
              required
              value={effectiveAccountId}
              onChange={(event) => setAccountId(event.target.value)}
              className="sw-inner-input w-full border-0 bg-transparent py-3 md:py-2 text-[14px] text-[#171B26] focus:outline-none"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.isArchived
                    ? `${account.name} (${account.currency} · archivada)`
                    : `${account.name} (${account.currency})`}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-[11px] text-[#767586]">
            Moneda del movimiento:{' '}
            <strong className="font-semibold text-[#464554]">{accountCurrency}</strong> (según la
            cuenta elegida)
          </p>
        </div>

        {isTransfer && (
          <div>
            <label
              htmlFor="transaction-destination-account"
              className="block text-sm font-medium text-slate-700"
            >
              Cuenta destino
            </label>
            {destinationOptions.length === 0 ? (
              <p className="mt-1 rounded-lg border border-[#C7C4D7]/50 bg-[#F2F3FF]/60 px-3 py-2 text-xs text-[#464554]">
                Necesitás al menos dos cuentas activas en {accountCurrency} para registrar una
                transferencia.
              </p>
            ) : (
              <div className="sw-field-group mt-1 flex items-center gap-2 rounded-lg border border-[#C7C4D7]/50 bg-white pr-3 focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
                  <EntityLogo iconKey={selectedDestinationAccount?.icon_key ?? 'cash'} size={22} />
                </span>
                <select
                  id="transaction-destination-account"
                  required
                  value={effectiveDestinationAccountId}
                  onChange={(event) => setDestinationAccountId(event.target.value)}
                  className="sw-inner-input w-full border-0 bg-transparent py-3 md:py-2 text-[14px] text-[#171B26] focus:outline-none"
                >
                  {destinationOptions.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.isArchived
                        ? `${account.name} (${account.currency} · archivada)`
                        : `${account.name} (${account.currency})`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="transaction-amount" className="block text-sm font-medium text-slate-700">
            Monto
          </label>
          <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
              {currencyInputLabel(accountCurrency)}
            </span>
            <input
              id="transaction-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
            />
          </div>
        </div>

        {allowInstallments && type === 'expense' && (
          <div className="space-y-3 rounded-xl border border-[#C7C4D7]/50 bg-[#F8F8FF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#464554]">
                Plan de cuotas
              </span>
              <div className="flex items-center gap-1.5">
                {INSTALLMENT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setInstallments(preset)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      installments === preset
                        ? 'bg-[#4648D4] text-white'
                        : 'border border-[#C7C4D7]/70 bg-white text-[#464554] hover:bg-[#F2F3FF]'
                    }`}
                  >
                    {preset === 1 ? '1 pago' : `${preset}x`}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={60}
                  aria-label="Cantidad personalizada de cuotas"
                  value={installments}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10)
                    setInstallments(Number.isNaN(parsed) ? 1 : Math.min(60, Math.max(1, parsed)))
                  }}
                  className="w-14 rounded-md border border-[#C7C4D7]/70 bg-white px-2 py-1 text-center text-xs font-semibold tabular-nums text-[#171B26]"
                />
              </div>
            </div>

            {installments > 1 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#464554]">El monto ingresado es:</span>
                  <div className="inline-flex rounded-lg bg-[#EBEDFC] p-0.5">
                    <button
                      type="button"
                      onClick={() => setAmountIsTotal(true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        amountIsTotal ? 'bg-white text-[#4648D4] shadow-sm' : 'text-[#464554]'
                      }`}
                    >
                      Total de la compra
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountIsTotal(false)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        !amountIsTotal ? 'bg-white text-[#4648D4] shadow-sm' : 'text-[#464554]'
                      }`}
                    >
                      Por cuota
                    </button>
                  </div>
                </div>
                {Number(amount) > 0 && (
                  <p className="text-xs text-[#464554]">
                    Se generarán{' '}
                    <strong className="text-[#171B26]">{installments} cuotas mensuales</strong> de{' '}
                    <strong className="tabular-nums text-[#171B26]">
                      {currencyPrefix(accountCurrency)}{' '}
                      {formatARS(
                        amountIsTotal ? Number(amount) / installments : Number(amount),
                      )}
                    </strong>{' '}
                    (total{' '}
                    <strong className="tabular-nums text-[#171B26]">
                      {currencyPrefix(accountCurrency)}{' '}
                      {formatARS(
                        amountIsTotal ? Number(amount) : Number(amount) * installments,
                      )}
                    </strong>
                    ).
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="transaction-date"
            className="block text-sm font-medium text-slate-700"
          >
            Fecha
          </label>
          <input
            id="transaction-date"
            type="date"
            required
            value={transactionDate}
            onChange={(event) => setTransactionDate(event.target.value)}
            className={`mt-1 ${FIELD_CLASSES} px-3 py-3 md:py-2`}
          />
        </div>

        <div>
          <label
            htmlFor="transaction-description"
            className="block text-sm font-medium text-slate-700"
          >
            Descripción
          </label>
          <input
            id="transaction-description"
            type="text"
            maxLength={140}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Opcional, hasta 140 caracteres"
            className={`mt-1 ${FIELD_CLASSES} px-3 py-3 md:py-2`}
          />
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending || isDemo}
            className="rounded-lg bg-[#4648D4] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Guardando…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function Transactions() {
  const { user } = useAuth()
  const { hidden } = usePrivacy()
  const isDemo = user?.is_demo === true
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: accounts } = useAccounts()
  const { data: categories } = useCategories()
  const [filters, setFilters] = useState<TransactionFilters>(INITIAL_FILTERS)
  const [searchInput, setSearchInput] = useState('')
  const transactions = useTransactions(filters)
  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction()
  const deleteTransaction = useDeleteTransaction()
  const exportMutation = useMutation({
    mutationFn: () => exportTransactionsCsv(filters),
  })

  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Transaction | null>(null)
  const [deleting, setDeleting] = useState<Transaction | null>(null)
  const isNewParam = searchParams.get('new') === '1'

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 },
      )
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  // Any filter change resets the window to the first page (design D10).
  const setFilter = (patch: Partial<TransactionFilters>) =>
    setFilters((prev) => ({ ...prev, ...patch, page: 1 }))

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    createTransaction.reset()
    updateTransaction.reset()
    if (searchParams.get('new') === '1') {
      const next = new URLSearchParams(searchParams)
      next.delete('new')
      setSearchParams(next, { replace: true })
    }
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteTransaction.reset()
  }

  const handleCreate = (input: TransactionInput) => {
    createTransaction.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: TransactionInput) => {
    if (editing === null) return
    updateTransaction.mutate({ id: editing.id, input }, { onSuccess: closeForm })
  }

  const page = transactions.data
  const canCreate = (accounts ?? []).length > 0

  const handleDelete = (scope: 'single' | 'group' = 'single') => {
    if (deleting === null) return
    // D11: demo confirmations never fire a mutation.
    if (isDemo) return
    deleteTransaction.mutate(
      { id: deleting.id, scope },
      {
        onSuccess: () => {
          setDeleting(null)
          deleteTransaction.reset()
          if (page !== undefined && page.items.length === 1 && filters.page > 1) {
            setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
          }
        },
      },
    )
  }

  const openCreate = () => {
    if (!canCreate) return
    createTransaction.reset()
    updateTransaction.reset()
    setCreating(true)
  }

  const monthChoices = useMemo(() => monthOptions(12), [])
  const totalPages = page !== undefined ? Math.max(1, Math.ceil(page.total / page.page_size)) : 1

  const formAccounts = useMemo<FormAccountOption[]>(() => {
    const result: FormAccountOption[] = [...(accounts ?? [])]
    if (editing !== null && !result.some((account) => account.id === editing.account.id)) {
      result.push({ ...editing.account, currency: editing.currency as CurrencyCode, isArchived: true })
    }
    if (
      editing?.destination_account != null &&
      !result.some((account) => account.id === editing.destination_account?.id)
    ) {
      result.push({
        ...editing.destination_account,
        currency: editing.currency as CurrencyCode,
        isArchived: true,
      })
    }
    return result
  }, [accounts, editing])

  const formCategories = useMemo<FormCategoryOption[]>(() => {
    const active: FormCategoryOption[] = categories ?? []
    if (
      editing?.category != null &&
      !active.some((category) => category.id === editing.category?.id)
    ) {
      return [...active, { ...editing.category, isArchived: true }]
    }
    return active
  }, [categories, editing])

  // D7: the two zero-result views are different dead ends — no history at all
  // versus filters that match nothing.
  const hasActiveFilters =
    filters.search !== '' ||
    filters.type !== 'all' ||
    filters.category_id !== null ||
    filters.account_id !== null ||
    filters.currency !== null ||
    filters.month !== null

  return (
    <section>
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
        Transacciones
      </h1>
      <p className="mt-1 text-[15px] text-[#464554]">
        Cada ingreso y gasto, con el detalle de cuándo, cuánto y en qué cuenta.
      </p>

      {accounts !== undefined && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {accounts.map((account) => (
            <AccountSummaryCard
              key={account.id}
              account={account}
              selected={filters.account_id === account.id}
              onSelect={(selectedAccount) =>
                setFilter({
                  account_id: filters.account_id === selectedAccount.id ? null : selectedAccount.id,
                })
              }
            />
          ))}
        </div>
      )}

      <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-display text-base font-semibold text-[#171B26]">
          Historial de movimientos
        </h2>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => exportMutation.mutate()}
            disabled={exportMutation.isPending || page === undefined || page.total === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-4 py-3 text-[14px] font-semibold text-[#464554] shadow-sm transition-colors hover:bg-[#F2F3FF] hover:text-[#171B26] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto md:py-2.5"
          >
            <Download size={16} aria-hidden="true" />
            {exportMutation.isPending ? 'Exportando…' : 'Exportar CSV'}
          </button>
          <button
            type="button"
            onClick={openCreate}
            disabled={!canCreate}
            title={!canCreate ? 'Necesitás al menos una cuenta activa' : undefined}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Plus size={18} aria-hidden="true" />
            Nuevo movimiento
          </button>
        </div>
      </div>

      {exportMutation.isError && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {errorMessage(exportMutation.error)}
        </p>
      )}

      {transactions.isLoading && (
        <div
          className="mt-6 space-y-3 rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm animate-pulse"
          aria-busy="true"
          aria-label="Cargando movimientos"
        >
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center justify-between gap-4 py-2">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-[#EBEDFC]" />
                <div className="space-y-1.5">
                  <div className="h-4 w-40 rounded bg-[#EBEDFC]" />
                  <div className="h-3 w-24 rounded bg-[#EBEDFC]" />
                </div>
              </div>
              <div className="h-4 w-24 rounded bg-[#EBEDFC]" />
            </div>
          ))}
        </div>
      )}
      {transactions.isError && (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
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

      {page !== undefined && (
        <>
          {/* Filter bar (§5.7/§7.2): search full width, selects in a 2-col grid below md. */}
          <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-6 md:gap-3">
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Buscar por descripción…"
              aria-label="Buscar por descripción"
              className={`col-span-2 px-3 py-3 md:py-2 md:col-span-1 ${FIELD_CLASSES}`}
            />
            <select
              aria-label="Tipo"
              value={filters.type}
              onChange={(event) =>
                setFilter({ type: event.target.value as TransactionFilters['type'] })
              }
              className={SELECT_CLASSES}
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Categoría"
              value={filters.category_id ?? ''}
              onChange={(event) =>
                setFilter({ category_id: event.target.value === '' ? null : event.target.value })
              }
              className={SELECT_CLASSES}
            >
              <option value="">Categoría: Todas</option>
              {(categories ?? []).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Cuenta"
              value={filters.account_id ?? ''}
              onChange={(event) =>
                setFilter({ account_id: event.target.value === '' ? null : event.target.value })
              }
              className={SELECT_CLASSES}
            >
              <option value="">Cuenta: Todas</option>
              {(accounts ?? []).map((account) => (
                <option key={account.id} value={account.id}>
                  {account.name} ({account.currency})
                </option>
              ))}
            </select>
            <select
              aria-label="Mes"
              value={filters.month ?? ''}
              onChange={(event) =>
                setFilter({ month: event.target.value === '' ? null : event.target.value })
              }
              className={SELECT_CLASSES}
            >
              <option value="">Mes: Todos</option>
              {monthChoices.map((month) => (
                <option key={month.value} value={month.value}>
                  {month.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Moneda"
              value={filters.currency ?? ''}
              onChange={(event) =>
                setFilter({
                  currency: event.target.value === '' ? null : (event.target.value as CurrencyCode),
                })
              }
              className={SELECT_CLASSES}
            >
              <option value="">Moneda: Todas</option>
              <option value="ARS">ARS ($)</option>
              <option value="USD">USD (US$)</option>
            </select>
          </div>

          {(hasActiveFilters || searchInput !== '') && (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  setFilters({ ...INITIAL_FILTERS })
                }}
                className="text-xs font-semibold text-[#4648D4] hover:underline"
              >
                Limpiar filtros
              </button>
            </div>
          )}

          {page.total === 0 ? (
            hasActiveFilters ? (
              <div className="mt-4 rounded-xl border-2 border-dashed border-[#C7C4D7]/70 bg-white/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-[#171B26]">
                  Ningún movimiento coincide con los filtros aplicados.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('')
                    setFilters({ ...INITIAL_FILTERS })
                  }}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-4 py-3 text-[14px] md:py-2.5 font-semibold text-[#4648D4] shadow-sm transition-all hover:bg-[#E1E0FF]/30 active:scale-95"
                >
                  Limpiar filtros
                </button>
              </div>
            ) : (
              <div className="mt-4 rounded-xl border-2 border-dashed border-[#C7C4D7]/70 bg-white/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-[#171B26]">Todavía no hay movimientos</p>
                <p className="mt-1 text-sm text-[#464554]">
                  Registrá tu primer ingreso o gasto para empezar a ver tu historial.
                </p>
                <button
                  type="button"
                  onClick={openCreate}
                  disabled={!canCreate}
                  title={!canCreate ? 'Necesitás al menos una cuenta activa' : undefined}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={18} />
                  Nuevo movimiento
                </button>
              </div>
            )
          ) : (
            <div className="mt-4 overflow-hidden rounded-xl border border-[#C7C4D7]/40 bg-white shadow-sm">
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
                  {page.items.map((transaction) => (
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
                                Cuota {transaction.installment_number}/
                                {transaction.installment_total}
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
                        {hidden
                          ? `${currencyPrefix(transaction.currency)} ${MASKED_AMOUNT}`
                          : transaction.type === 'transfer'
                            ? `${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`
                            : `${transaction.type === 'income' ? '+' : '-'} ${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              createTransaction.reset()
                              updateTransaction.reset()
                              setEditing(transaction)
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#E1E0FF]/40 hover:text-[#4648D4]"
                            title="Editar movimiento"
                            aria-label={`Editar ${transactionLabel(transaction)}`}
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteTransaction.reset()
                              setDeleting(transaction)
                            }}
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
                {page.items.map((transaction) => (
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
                                Cuota {transaction.installment_number}/
                                {transaction.installment_total}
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
                        {hidden
                          ? `${currencyPrefix(transaction.currency)} ${MASKED_AMOUNT}`
                          : transaction.type === 'transfer'
                            ? `${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`
                            : `${transaction.type === 'income' ? '+' : '-'} ${currencyPrefix(transaction.currency)} ${formatARS(transaction.amount)}`}
                      </p>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            createTransaction.reset()
                            updateTransaction.reset()
                            setEditing(transaction)
                          }}
                          className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#E1E0FF]/40 hover:text-[#4648D4]"
                          title="Editar movimiento"
                          aria-label={`Editar ${transactionLabel(transaction)}`}
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deleteTransaction.reset()
                            setDeleting(transaction)
                          }}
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

              {/* Pagination footer (§5.6). */}
              <div className="flex flex-col gap-3 border-t border-[#C7C4D7]/30 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-[#464554]">
                  Mostrando {page.total === 0 ? 0 : (page.page - 1) * page.page_size + 1}–
                  {Math.min(page.page * page.page_size, page.total)} de {page.total} movimientos
                </p>
                <nav aria-label="Paginación" className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}
                    disabled={page.page <= 1}
                    className="rounded-lg px-2.5 py-3 md:px-2 md:py-1.5 text-sm font-semibold text-[#464554] hover:text-[#4648D4] disabled:opacity-40 disabled:hover:text-[#464554]"
                  >
                    Anterior
                  </button>
                  {paginationItems(page.page, totalPages).map((item) =>
                    typeof item === 'string' ? (
                      <span
                        key={item}
                        aria-hidden="true"
                        className="px-1.5 text-sm text-[#464554]"
                      >
                        …
                      </span>
                    ) : (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setFilters((prev) => ({ ...prev, page: item }))}
                        aria-label={`Página ${item}`}
                        aria-current={item === page.page ? 'page' : undefined}
                        className={`flex h-11 w-11 items-center justify-center md:h-8 md:w-8 rounded-lg text-sm font-medium tabular-nums ${
                          item === page.page
                            ? 'bg-[#4648D4] text-white'
                            : 'text-[#464554] hover:bg-[#F2F3FF]'
                        }`}
                      >
                        {item}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                    disabled={page.page >= totalPages}
                    className="rounded-lg px-2.5 py-3 md:px-2 md:py-1.5 text-sm font-semibold text-[#464554] hover:text-[#4648D4] disabled:opacity-40 disabled:hover:text-[#464554]"
                  >
                    Siguiente
                  </button>
                </nav>
              </div>
            </div>
          )}
        </>
      )}

      {(((creating || isNewParam) && canCreate) || editing !== null) && (
        <TransactionForm
          title={editing !== null ? 'Editar movimiento' : 'Nuevo movimiento'}
          submitLabel={editing !== null ? 'Guardar cambios' : 'Registrar movimiento'}
          allowInstallments={editing === null}
          categories={formCategories}
          accounts={formAccounts}
          isPending={createTransaction.isPending || updateTransaction.isPending}
          isDemo={isDemo}
          error={
            editing !== null
              ? updateTransaction.error !== null
                ? errorMessage(updateTransaction.error)
                : null
              : createTransaction.error !== null
                ? errorMessage(createTransaction.error)
                : null
          }
          initial={
            editing !== null
              ? {
                  type: editing.type,
                  amount: editing.amount.toFixed(2),
                  transaction_date: editing.transaction_date,
                  account_id: editing.account.id,
                  category_id: editing.category?.id ?? null,
                  destination_account_id: editing.destination_account?.id ?? null,
                  description: editing.description,
                }
              : {
                  type: 'expense',
                  amount: '',
                  transaction_date: todayISO(),
                  account_id: (accounts ?? [])[0]?.id ?? '',
                  category_id: (categories ?? []).find((category) => category.type === 'expense')
                    ?.id ?? '',
                  destination_account_id: null,
                  description: null,
                }
          }
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar movimiento" onClose={closeDelete}>
          <p className="text-sm text-[#464554]">
            ¿Eliminar el movimiento <strong>{transactionLabel(deleting)}</strong> del{' '}
            {formatTransactionDate(deleting.transaction_date)}? Esta acción no se puede deshacer.
          </p>
          <div className="mt-3">
            <DemoNotice />
          </div>
          {deleteTransaction.error !== null && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {errorMessage(deleteTransaction.error)}
            </p>
          )}
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={closeDelete}
              className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            {deleting.installment_group_id !== null && (
              <button
                type="button"
                onClick={() => handleDelete('group')}
                disabled={deleteTransaction.isPending || isDemo}
                className="rounded-lg border border-[#BA1A1A] bg-white px-4 py-3 md:py-2 text-sm font-semibold text-[#BA1A1A] hover:bg-[#FFDAD6]/40 disabled:opacity-60"
              >
                Eliminar las {deleting.installment_total} cuotas
              </button>
            )}
            <button
              type="button"
              onClick={() => handleDelete('single')}
              disabled={deleteTransaction.isPending || isDemo}
              className="rounded-lg bg-[#BA1A1A] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
            >
              {deleteTransaction.isPending
                ? 'Eliminando…'
                : deleting.installment_group_id !== null
                  ? 'Solo esta cuota'
                  : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
