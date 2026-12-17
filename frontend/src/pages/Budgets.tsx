import { Copy, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import {
  useBudgets,
  useCopyPreviousBudgets,
  useCreateBudget,
  useDeleteBudget,
  useUpdateBudget,
  type Budget,
  type BudgetInput,
} from '../api/budgets'
import { useAuth } from '../auth/store'
import { BudgetFormModal } from '../components/BudgetFormModal'
import { BudgetProgressBar } from '../components/BudgetProgressBar'
import { DemoNotice } from '../components/DemoNotice'
import { Modal } from '../components/Modal'
import { MonthSelector } from '../components/MonthSelector'
import { errorMessage } from '../lib/errors'
import { currentMonth, monthLabel } from '../lib/months'

export default function Budgets() {
  const { user } = useAuth()
  const isDemo = user?.is_demo === true
  const [month, setMonth] = useState(currentMonth)
  const budgets = useBudgets(month)
  const createBudget = useCreateBudget()
  const updateBudget = useUpdateBudget()
  const deleteBudget = useDeleteBudget()
  const copyPrevious = useCopyPreviousBudgets()

  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Budget | null>(null)
  const [deleting, setDeleting] = useState<Budget | null>(null)
  const [copyNotice, setCopyNotice] = useState<string | null>(null)

  const handleMonthChange = (nextMonth: string) => {
    setMonth(nextMonth)
    setCopyNotice(null)
    copyPrevious.reset()
  }

  const handleCopyPrevious = () => {
    if (isDemo) return
    setCopyNotice(null)
    copyPrevious.mutate(month, {
      onSuccess: ({ created, skipped }) => {
        if (created.length > 0) {
          const suffix =
            skipped > 0
              ? ` (${skipped} omitido${skipped === 1 ? '' : 's'} por ya existir o estar archivados)`
              : ''
          setCopyNotice(
            `Se copiaron ${created.length} presupuesto${created.length === 1 ? '' : 's'} del mes anterior${suffix}.`,
          )
        } else if (skipped > 0) {
          setCopyNotice('Todos los presupuestos activos del mes anterior ya existen en este mes.')
        } else {
          setCopyNotice('No había presupuestos en el mes anterior para copiar.')
        }
      },
    })
  }

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    createBudget.reset()
    updateBudget.reset()
  }

  const handleCreate = (input: BudgetInput) => {
    createBudget.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: BudgetInput) => {
    if (editing === null) return
    updateBudget.mutate({ id: editing.id, input }, { onSuccess: closeForm })
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteBudget.reset()
  }

  const handleDelete = () => {
    if (deleting === null) return
    // D11: demo confirmations never fire a mutation.
    if (isDemo) return
    deleteBudget.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null)
        deleteBudget.reset()
      },
    })
  }

  const openCreate = () => {
    createBudget.reset()
    updateBudget.reset()
    setCreating(true)
  }

  const rows = budgets.data ?? []

  return (
    <section>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
            Presupuestos
          </h1>
          <p className="mt-1 text-[15px] text-[#464554]">
            Límites mensuales por categoría, con tu avance y alertas al 80% y 100%.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MonthSelector month={month} onChange={handleMonthChange} />
          <button
            type="button"
            onClick={handleCopyPrevious}
            disabled={copyPrevious.isPending || isDemo}
            title={isDemo ? 'No disponible en modo demo' : undefined}
            className="inline-flex items-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-4 py-3 text-[14px] md:py-2.5 font-semibold text-[#464554] shadow-sm transition-colors hover:bg-[#F2F3FF] hover:text-[#171B26] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy size={16} aria-hidden="true" />
            {copyPrevious.isPending ? 'Copiando…' : 'Copiar mes anterior'}
          </button>
          {/* Demo visitors keep the controls: the form disables its save and
              never fires a mutation (D11). */}
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95"
          >
            <Plus size={18} aria-hidden="true" />
            Nuevo presupuesto
          </button>
        </div>
      </div>

      {copyNotice !== null && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
        >
          <p>{copyNotice}</p>
          <button
            type="button"
            onClick={() => setCopyNotice(null)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-1 md:h-auto md:w-auto text-[#006C49] hover:bg-[#6FFBBE]/40"
            aria-label="Cerrar aviso"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {copyPrevious.isError && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {errorMessage(copyPrevious.error)}
        </p>
      )}

      {budgets.isLoading && (
        <div
          className="mt-6 space-y-4 rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm animate-pulse"
          aria-busy="true"
          aria-label="Cargando presupuestos"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2">
              <div className="flex justify-between">
                <div className="h-4 w-36 rounded bg-[#EBEDFC]" />
                <div className="h-4 w-28 rounded bg-[#EBEDFC]" />
              </div>
              <div className="h-2 w-full rounded-full bg-[#EBEDFC]" />
            </div>
          ))}
        </div>
      )}
      {budgets.isError && (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          <span>{errorMessage(budgets.error)}</span>
          <button
            type="button"
            onClick={() => budgets.refetch()}
            className="shrink-0 font-semibold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {budgets.data !== undefined && rows.length === 0 && (
        <div className="mt-6 rounded-2xl border border-[#C7C4D7]/40 bg-white p-10 text-center shadow-sm">
          <h2 className="font-display text-2xl font-bold text-[#171B26]">
            Sin presupuestos para {monthLabel(month)}
          </h2>
          <p className="mt-2 text-[15px] text-[#464554]">
            Creá tu primer presupuesto para este mes y controlá cuánto gastás por categoría.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCopyPrevious}
              disabled={copyPrevious.isPending || isDemo}
              title={isDemo ? 'No disponible en modo demo' : undefined}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C7C4D7]/70 bg-white px-4 py-3 text-[14px] md:py-2.5 font-semibold text-[#464554] shadow-sm transition-colors hover:bg-[#F2F3FF] hover:text-[#171B26] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Copy size={16} aria-hidden="true" />
              {copyPrevious.isPending ? 'Copiando…' : 'Copiar mes anterior'}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95"
            >
              <Plus size={18} aria-hidden="true" />
              Crear mi primer presupuesto
            </button>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-6 divide-y divide-[#C7C4D7]/30 rounded-2xl border border-[#C7C4D7]/40 bg-white px-6 shadow-sm">
          {rows.map((budget) => (
            <div key={budget.id} className="flex items-center gap-4 py-4">
              <div className="min-w-0 flex-1">
                <BudgetProgressBar budget={budget} />
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    createBudget.reset()
                    updateBudget.reset()
                    setEditing(budget)
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#E1E0FF]/40 hover:text-[#4648D4]"
                  title="Editar presupuesto"
                  aria-label={`Editar presupuesto de ${budget.category.name}`}
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteBudget.reset()
                    setDeleting(budget)
                  }}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                  title="Eliminar presupuesto"
                  aria-label={`Eliminar presupuesto de ${budget.category.name}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {(creating || editing !== null) && (
        <BudgetFormModal
          month={month}
          budget={editing}
          isPending={createBudget.isPending || updateBudget.isPending}
          isDemo={isDemo}
          error={editing !== null ? updateBudget.error : createBudget.error}
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar presupuesto" onClose={closeDelete}>
          <p className="text-sm text-[#464554]">
            ¿Eliminar el presupuesto de <strong>{deleting.category.name}</strong> de{' '}
            {monthLabel(deleting.month)}? Esta acción no se puede deshacer.
          </p>
          <div className="mt-3">
            <DemoNotice />
          </div>
          {deleteBudget.error !== null && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {errorMessage(deleteBudget.error)}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeDelete}
              className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleteBudget.isPending || isDemo}
              className="rounded-lg bg-[#BA1A1A] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
            >
              {deleteBudget.isPending ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
