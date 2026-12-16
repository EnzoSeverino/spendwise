import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { useCategories } from '../api/categories'
import type { Budget, BudgetInput } from '../api/budgets'
import { monthLabel } from '../lib/months'
import { DemoNotice } from './DemoNotice'
import { Modal } from './Modal'

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

const FIELD_CLASSES =
  'w-full rounded-lg border border-[#C7C4D7]/50 bg-white text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15'
const SELECT_CLASSES = `${FIELD_CLASSES} py-3 md:py-2 pl-3 pr-9`

interface BudgetFormModalProps {
  /** The screen's selected month (`YYYY-MM`) — the single source of month truth (D11). */
  month: string
  /** The budget being edited, or `null` when creating. */
  budget: Budget | null
  isPending: boolean
  /** D11: demo sessions explore the form but never submit. */
  isDemo: boolean
  /** Raw mutation error; surfaced inline via `errorMessage()` (409/422/DEMO_READ_ONLY). */
  error: unknown | null
  onSubmit: (input: BudgetInput) => void
  onClose: () => void
}

/** D11 create/edit budget form in the house `Modal` with controlled inputs. */
export function BudgetFormModal({
  month,
  budget,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: BudgetFormModalProps) {
  const { data: categories } = useCategories()
  const editing = budget !== null

  // The category selector offers only active expense categories (spec).
  const expenseCategories = (categories ?? []).filter(
    (category) => category.type === 'expense' && category.is_active,
  )
  // An archived category is absent from the listing; keep the edit label truthful.
  if (editing && !expenseCategories.some((category) => category.id === budget.category.id)) {
    expenseCategories.push({
      id: budget.category.id,
      name: budget.category.name,
      type: 'expense',
      color: budget.category.color,
      icon_key: budget.category.icon_key,
      is_active: budget.category.is_active,
    })
  }

  const [categoryId, setCategoryId] = useState(
    budget?.category.id ?? expenseCategories[0]?.id ?? '',
  )
  const [limit, setLimit] = useState(budget !== null ? budget.limit_amount.toFixed(2) : '')
  const [localError, setLocalError] = useState<string | null>(null)

  // The options may arrive after mount; keep the select's value and the payload
  // in sync with the first offer while no explicit choice was made yet.
  const effectiveCategoryId =
    categoryId !== '' ? categoryId : (expenseCategories[0]?.id ?? '')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // D11: the demo submit path is a no-op — not even Enter can fire a request.
    if (isDemo) return
    if (!(Number(limit) > 0)) {
      setLocalError('El límite debe ser mayor a cero')
      return
    }
    setLocalError(null)
    onSubmit({ category_id: effectiveCategoryId, month, limit_amount: limit })
  }

  return (
    <Modal title={editing ? 'Editar presupuesto' : 'Nuevo presupuesto'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <DemoNotice />
        {(localError ?? (error !== null ? errorMessage(error) : null)) !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {localError ?? errorMessage(error)}
          </p>
        )}

        <div>
          <label htmlFor="budget-category" className="block text-sm font-medium text-slate-700">
            Categoría
          </label>
          <select
            id="budget-category"
            required
            value={effectiveCategoryId}
            disabled={editing}
            onChange={(event) => setCategoryId(event.target.value)}
            className={`mt-1 ${SELECT_CLASSES} disabled:opacity-60`}
          >
            {expenseCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700">Mes</span>
          {/* The screen's selector stays the single source of month truth (D11). */}
          <p className="mt-1 rounded-lg border border-[#C7C4D7]/50 bg-[#F2F3FF]/40 px-3 py-2 text-[14px] text-[#171B26]">
            {monthLabel(month)}
          </p>
        </div>

        <div>
          <label htmlFor="budget-limit" className="block text-sm font-medium text-slate-700">
            Límite
          </label>
          <div className="mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">ARS $</span>
            <input
              id="budget-limit"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={limit}
              onChange={(event) => setLimit(event.target.value)}
              className="w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
            />
          </div>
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
            className="rounded-lg bg-[#6063EE] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#4A4DD4] disabled:opacity-60"
          >
            {isPending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear presupuesto'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
