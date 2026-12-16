import { Link } from 'react-router-dom'
import { useBudgets } from '../api/budgets'
import { ApiError } from '../api/client'
import { BudgetProgressBar } from './BudgetProgressBar'

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

interface BudgetAlertsPanelProps {
  /** Calendar month as `YYYY-MM` — the panel follows the dashboard selector (D12). */
  month: string
}

/** DESIGN.md §7.2 "Presupuestos y Alertas" panel (D12): the month's alerting budgets. */
export function BudgetAlertsPanel({ month }: BudgetAlertsPanelProps) {
  const budgets = useBudgets(month)
  // US-10 lists the alerting ones; the endpoint's ordering brings exceeded first.
  const alerts = (budgets.data ?? []).filter((budget) => budget.status !== 'ok')

  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-[#171B26]">Presupuestos y Alertas</h2>
        <Link
          to="/budgets"
          className="text-[14px] font-semibold text-[#4648D4] hover:underline"
        >
          Configurar
        </Link>
      </div>

      {budgets.isLoading && (
        <p className="mt-4 text-sm text-[#464554]">Cargando presupuestos…</p>
      )}
      {budgets.isError && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {errorMessage(budgets.error)}
        </p>
      )}

      {budgets.data !== undefined && alerts.length === 0 && (
        <div className="mt-4 rounded-lg border border-[#C7C4D7]/40 bg-[#F2F3FF]/40 px-4 py-4 text-center">
          <p className="text-sm text-[#464554]">
            Todo en orden: ningún presupuesto de este mes está cerca de su límite.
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
