import { Download, Plus } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAccounts } from '@/features/accounts/application/useAccounts'
import { AccountSummaryCard } from '@/features/accounts/components/AccountSummaryCard'
import { useAuth } from '@/features/auth/application/AuthContext'
import { useCategories } from '@/features/categories/application/useCategories'
import { errorMessage } from '@/shared/lib/errors'
import type { CurrencyCode } from '@/shared/lib/format'
import { monthOptions } from '@/shared/lib/months'
import {
  useCreateTransaction,
  useDeleteTransaction,
  useExportTransactionsCsv,
  useTransactions,
  useUpdateTransaction,
} from '../application/useTransactions'
import { DeleteTransactionModal } from '../components/DeleteTransactionModal'
import { TransactionFiltersBar } from '../components/TransactionFiltersBar'
import { TransactionFormModal } from '../components/TransactionFormModal'
import { TransactionListTable } from '../components/TransactionListTable'
import { TransactionPagination } from '../components/TransactionPagination'
import { INITIAL_FILTERS, todayISO } from '../domain/transaction.helpers'
import type {
  FormAccountOption,
  FormCategoryOption,
  Transaction,
  TransactionFilters,
  TransactionInput,
} from '../domain/transaction.types'

export default function TransactionsPage() {
  const { user } = useAuth()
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
  const exportMutation = useExportTransactionsCsv()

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

  const resetFilters = () => {
    setSearchInput('')
    setFilters({ ...INITIAL_FILTERS })
  }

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
    if (deleting === null || isDemo) return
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
            onClick={() => exportMutation.mutate(filters)}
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
          <TransactionFiltersBar
            filters={filters}
            searchInput={searchInput}
            categories={categories ?? []}
            accounts={accounts ?? []}
            monthChoices={monthChoices}
            hasActiveFilters={hasActiveFilters}
            onSearchChange={setSearchInput}
            onFilterChange={setFilter}
            onReset={resetFilters}
          />

          {page.total === 0 ? (
            hasActiveFilters ? (
              <div className="mt-4 rounded-xl border-2 border-dashed border-[#C7C4D7]/70 bg-white/60 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-[#171B26]">
                  Ningún movimiento coincide con los filtros aplicados.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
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
              <TransactionListTable
                items={page.items}
                onEdit={(transaction) => {
                  createTransaction.reset()
                  updateTransaction.reset()
                  setEditing(transaction)
                }}
                onDelete={(transaction) => {
                  deleteTransaction.reset()
                  setDeleting(transaction)
                }}
              />
              <TransactionPagination
                page={page.page}
                pageSize={page.page_size}
                total={page.total}
                totalPages={totalPages}
                onPageChange={(nextPage) => setFilters((prev) => ({ ...prev, page: nextPage }))}
              />
            </div>
          )}
        </>
      )}

      {(((creating || isNewParam) && canCreate) || editing !== null) && (
        <TransactionFormModal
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
                  category_id:
                    (categories ?? []).find((category) => category.type === 'expense')?.id ?? '',
                  destination_account_id: null,
                  description: null,
                }
          }
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <DeleteTransactionModal
          transaction={deleting}
          isDemo={isDemo}
          isPending={deleteTransaction.isPending}
          error={deleteTransaction.error !== null ? errorMessage(deleteTransaction.error) : null}
          onConfirm={handleDelete}
          onClose={closeDelete}
        />
      )}
    </section>
  )
}
