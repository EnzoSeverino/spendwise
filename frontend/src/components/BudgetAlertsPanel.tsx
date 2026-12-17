import { Link } from 'react-router-dom'
import { useBudgets } from '../api/budgets'
import { errorMessage } from '../lib/errors'
import type { CurrencyCode } from '../lib/format'
import { BudgetProgressBar } from './BudgetProgressBar'

interface BudgetAlertsPanelProps {
  /** Calendar month as `YYYY-MM` — the panel follows the dashboard selector (D12). */
  month: string
  currency?: CurrencyCode
}

/** DESIGN.md §7.2 "Presupuestos y Alertas" panel (D12): the month's alerting budgets. */
export function BudgetAlertsPanel({ month, currency = 'ARS' }: BudgetAlertsPanelProps) {
  const budgets = useBudgets(month)
  // US-10 lists the alerting ones; the endpoint's ordering brings exceeded first.
  const allBudgets = (budgets.data ?? []).filter((budget) => budget.currency === currency)
  const alerts = allBudgets.filter((budget) => budget.status !== 'ok')

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold text-[#171B26]">Presupuestos y Alertas</h2>
        <Link
          to="/budgets"
          className="text-[14px] font-semibold text-[#4648D4] hover:underline"
        >
          Configurar
        </Link>
      </div>

      {budgets.isLoading && (
        <div className="mt-4 space-y-4 animate-pulse" aria-busy="true" aria-label="Cargando presupuestos">
          <div className="space-y-2">
            <div className="h-4 w-2/3 rounded bg-[#EBEDFC]" />
            <div className="h-2 w-full rounded-full bg-[#EBEDFC]" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-1/2 rounded bg-[#EBEDFC]" />
            <div className="h-2 w-full rounded-full bg-[#EBEDFC]" />
          </div>
        </div>
      )}
      {budgets.isError && (
        <div
          role="alert"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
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

      {budgets.data !== undefined && allBudgets.length === 0 && (
        <div className="mt-4 rounded-lg border border-[#C7C4D7]/40 bg-[#F2F3FF]/40 px-4 py-4 text-center">
          <p className="text-sm text-[#464554]">
            Todavía no configuraste presupuestos en {currency} para este mes.
          </p>
          <Link
            to="/budgets"
            className="mt-2 inline-block text-[14px] font-semibold text-[#4648D4] hover:underline"
          >
            Crear presupuesto
          </Link>
        </div>
      )}

      {budgets.data !== undefined && allBudgets.length > 0 && alerts.length === 0 && (
        <div className="mt-4 rounded-lg border border-[#C7C4D7]/40 bg-[#F2F3FF]/40 px-4 py-4 text-center">
          <p className="text-sm text-[#464554]">
            Todo en orden: ningún presupuesto en {currency} está cerca de su límite.
          </p>
          <Link
            to="/budgets"
            className="mt-2 inline-block text-[14px] font-semibold text-[#4648D4] hover:underline"
          >
            Administrar presupuestos
          </Link>
        </div>
      )}

      {alerts.length > 0 && (
        <div className="mt-4 space-y-5">
          {alerts.map((budget) => (
            <BudgetProgressBar key={budget.id} budget={budget} />
          ))}
        </div>
      )}
    </section>
  )
}
