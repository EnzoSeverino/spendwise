import { Landmark, PiggyBank, Plus, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useDashboardCategoryDistribution,
  useDashboardEvolution,
  useDashboardKpis,
} from '../api/dashboard'
import { ApiError } from '../api/client'
import { useTransactions } from '../api/transactions'
import { BudgetAlertsPanel } from '../components/BudgetAlertsPanel'
import { CategoryDonutChart } from '../components/CategoryDonutChart'
import { KpiCard } from '../components/KpiCard'
import { LatestTransactions } from '../components/LatestTransactions'
import { MonthlyEvolutionChart } from '../components/MonthlyEvolutionChart'
import { MonthSelector } from '../components/MonthSelector'
import { monthLabel } from '../lib/months'

function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

export default function Dashboard() {
  const [month, setMonth] = useState(currentMonth)
  const navigate = useNavigate()

  const kpis = useDashboardKpis(month)
  const evolution = useDashboardEvolution(month)
  const distribution = useDashboardCategoryDistribution(month)
  // D12: the friendly empty state is for a user without any movement at all,
  // not for a merely quiet month — one cheap total count answers that.
  const history = useTransactions({
    page: 1,
    search: '',
    type: 'all',
    category_id: null,
    account_id: null,
    month: null,
    page_size: 1,
  })

  const loading = kpis.isLoading || evolution.isLoading || distribution.isLoading
  const firstError = kpis.error ?? evolution.error ?? distribution.error
  const failed = kpis.isError || evolution.isError || distribution.isError
  const empty = history.data !== undefined && history.data.total === 0

  const kpiData = kpis.data
  const evolutionData = evolution.data
  const distributionData = distribution.data

  return (
    <section>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
            Dashboard
          </h1>
          <p className="mt-1 text-[15px] text-[#464554]">
            Tus ingresos, gastos y ahorro del mes, de un vistazo.
          </p>
        </div>
        <MonthSelector month={month} onChange={setMonth} />
      </div>

      {empty ? (
        <div className="mt-6 rounded-2xl border border-[#C7C4D7]/40 bg-white p-10 text-center shadow-sm">
          <h2 className="font-display text-2xl font-bold text-[#171B26]">
            Tu historial empieza hoy
          </h2>
          <p className="mt-2 text-[15px] text-[#464554]">
            Cargá tu primer ingreso o gasto para ver tus KPIs, gráficos y evolución mensual.
          </p>
          <button
            type="button"
            onClick={() => navigate('/transactions')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95"
          >
            <Plus size={18} />
            Cargar mi primer movimiento
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {loading && <p className="text-sm text-[#464554]">Cargando el resumen del mes…</p>}
          {failed && (
            <p
              role="alert"
              className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {errorMessage(firstError)}
            </p>
          )}

          {kpiData !== undefined && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Balance Total"
                icon={Landmark}
                iconClassName="bg-[#E1E0FF]/60 text-[#4648D4]"
                amount={kpiData.balance_total}
                footer={{ kind: 'accounts', count: kpiData.active_accounts }}
              />
              <KpiCard
                label="Ingresos del mes"
                icon={TrendingUp}
                iconClassName="bg-[#6FFBBE]/50 text-[#006C49]"
                amount={kpiData.income}
                footer={{
                  kind: 'variation',
                  variation: kpiData.income_variation,
                  favorableDirection: 'up',
                }}
              />
              <KpiCard
                label="Gastos del mes"
                icon={TrendingDown}
                iconClassName="bg-[#EBEDFC] text-[#464554]"
                amount={kpiData.expense}
                footer={{
                  kind: 'variation',
                  variation: kpiData.expense_variation,
                  favorableDirection: 'down',
                }}
              />
              <KpiCard
                label="Ahorro del mes"
                icon={PiggyBank}
                iconClassName="bg-[#6FFBBE]/50 text-[#006C49]"
                amount={kpiData.savings}
                footer={{
                  kind: 'variation',
                  variation: kpiData.savings_variation,
                  favorableDirection: 'up',
                }}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm lg:col-span-8">
              <h2 className="text-lg font-semibold text-[#171B26]">Evolución Mensual</h2>
              <p className="mt-1 text-[13px] text-[#464554]">
                Comparativa de ingresos y gastos
              </p>
              {evolutionData !== undefined && (
                <div className="mt-4 flex-1">
                  <MonthlyEvolutionChart series={evolutionData.series} />
                </div>
              )}
            </section>
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm lg:col-span-4">
              <h2 className="text-lg font-semibold text-[#171B26]">Gastos por Categoría</h2>
              <p className="mt-1 text-[13px] text-[#464554]">Distribución de {monthLabel(month)}</p>
              {distributionData !== undefined && (
                <div className="mt-4 flex-1">
                  <CategoryDonutChart
                    items={distributionData.items}
                    total={distributionData.items.reduce((sum, item) => sum + item.amount, 0)}
                  />
                </div>
              )}
            </section>
          </div>

          {/* §7.2 bottom row: movements and budget alerts share two columns on
              desktop, stacking below lg (D12 — the row change 05 reserved). */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
              <LatestTransactions month={month} />
            </section>
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
              <BudgetAlertsPanel month={month} />
            </section>
          </div>
        </div>
      )}
    </section>
  )
}
