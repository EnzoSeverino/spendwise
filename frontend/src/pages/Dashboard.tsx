import { Landmark, PiggyBank, Plus, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  useDashboardCategoryDistribution,
  useDashboardEvolution,
  useDashboardKpis,
} from '../api/dashboard'
import { useTransactions } from '../api/transactions'
import { BudgetAlertsPanel } from '../components/BudgetAlertsPanel'
import { CategoryDonutChart } from '../components/CategoryDonutChart'
import { DashboardInsightsPanel } from '../components/DashboardInsightsPanel'
import { GoalsSummaryPanel } from '../components/GoalsSummaryPanel'
import { KpiCard } from '../components/KpiCard'
import { LatestTransactions } from '../components/LatestTransactions'
import { MonthlyEvolutionChart } from '../components/MonthlyEvolutionChart'
import { MonthSelector } from '../components/MonthSelector'
import { UsdRateBar } from '../components/UsdRateBar'
import { errorMessage } from '../lib/errors'
import type { CurrencyCode } from '../lib/format'
import { currentMonth, monthLabel } from '../lib/months'

export default function Dashboard() {
  const [month, setMonth] = useState(currentMonth)
  const [currency, setCurrency] = useState<CurrencyCode>('ARS')
  const navigate = useNavigate()

  const kpis = useDashboardKpis(month, currency)
  const evolution = useDashboardEvolution(month, currency)
  const distribution = useDashboardCategoryDistribution(month, currency)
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
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Moneda del dashboard"
            className="inline-flex rounded-lg border border-[#C7C4D7]/60 bg-white p-0.5 shadow-sm"
          >
            {(['ARS', 'USD'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setCurrency(code)}
                aria-pressed={currency === code}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  currency === code
                    ? 'bg-[#4648D4] text-white'
                    : 'text-[#464554] hover:text-[#171B26]'
                }`}
              >
                {code}
              </button>
            ))}
          </div>
          <MonthSelector month={month} onChange={setMonth} />
          <button
            type="button"
            onClick={() => navigate('/transactions?new=1')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95 md:py-2.5"
          >
            <Plus size={18} aria-hidden="true" />
            Nuevo movimiento
          </button>
        </div>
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
            onClick={() => navigate('/transactions?new=1')}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] md:py-2.5 font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95"
          >
            <Plus size={18} aria-hidden="true" />
            Cargar mi primer movimiento
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {failed && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              <span>{errorMessage(firstError)}</span>
              <button
                type="button"
                onClick={() => {
                  if (kpis.isError) void kpis.refetch()
                  if (evolution.isError) void evolution.refetch()
                  if (distribution.isError) void distribution.refetch()
                }}
                className="shrink-0 font-semibold underline hover:no-underline"
              >
                Reintentar
              </button>
            </div>
          )}

          {loading && kpiData === undefined && (
            <div
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4 animate-pulse"
              aria-busy="true"
              aria-label="Cargando indicadores del mes"
            >
              {[0, 1, 2, 3].map((card) => (
                <div
                  key={card}
                  className="rounded-xl border border-[#C7C4D7]/50 bg-white p-5 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-4 w-28 rounded bg-[#EBEDFC]" />
                    <div className="h-8 w-8 rounded-lg bg-[#EBEDFC]" />
                  </div>
                  <div className="mt-4 h-7 w-36 rounded bg-[#EBEDFC]" />
                  <div className="mt-3 h-5 w-24 rounded-full bg-[#EBEDFC]" />
                </div>
              ))}
            </div>
          )}

          {kpiData !== undefined && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <KpiCard
                label="Balance Total"
                icon={Landmark}
                iconClassName="bg-[#E1E0FF]/60 text-[#4648D4]"
                amount={kpiData.balance_total}
                currency={currency}
                footer={{ kind: 'accounts', count: kpiData.active_accounts }}
              />
              <KpiCard
                label="Ingresos del mes"
                icon={TrendingUp}
                iconClassName="bg-[#6FFBBE]/50 text-[#006C49]"
                amount={kpiData.income}
                currency={currency}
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
                currency={currency}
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
                currency={currency}
                footer={{
                  kind: 'variation',
                  variation: kpiData.savings_variation,
                  favorableDirection: 'up',
                }}
              />
            </div>
          )}

          <UsdRateBar />

          <DashboardInsightsPanel month={month} currency={currency} />

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm lg:col-span-8">
              <h2 className="font-display text-lg font-semibold text-[#171B26]">Evolución Mensual</h2>
              <p className="mt-1 text-[13px] text-[#464554]">
                Comparativa de ingresos y gastos ({currency})
              </p>
              {evolution.isLoading && evolutionData === undefined && (
                <div className="mt-4 h-52 w-full animate-pulse rounded-lg bg-[#F2F3FF] md:h-64" />
              )}
              {evolutionData !== undefined && (
                <div className="mt-4 flex-1">
                  <MonthlyEvolutionChart series={evolutionData.series} currency={currency} />
                </div>
              )}
            </section>
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm lg:col-span-4">
              <h2 className="font-display text-lg font-semibold text-[#171B26]">Gastos por Categoría</h2>
              <p className="mt-1 text-[13px] text-[#464554]">
                Distribución de {monthLabel(month)} ({currency})
              </p>
              {distribution.isLoading && distributionData === undefined && (
                <div className="mt-4 flex flex-col items-center gap-4 animate-pulse">
                  <div className="h-44 w-44 rounded-full bg-[#F2F3FF]" />
                  <div className="h-4 w-3/4 rounded bg-[#EBEDFC]" />
                  <div className="h-4 w-2/3 rounded bg-[#EBEDFC]" />
                </div>
              )}
              {distributionData !== undefined && (
                <div className="mt-4 flex-1">
                  <CategoryDonutChart
                    items={distributionData.items}
                    currency={currency}
                    total={
                      kpiData !== undefined
                        ? kpiData.expense
                        : distributionData.items.reduce((sum, item) => sum + item.amount, 0)
                    }
                  />
                </div>
              )}
            </section>
          </div>

          {/* §7.2 bottom row: movements and budget alerts share two columns on
              desktop, stacking below lg (D12 — the row change 05 reserved). */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
              <LatestTransactions month={month} currency={currency} />
            </section>
            <section className="flex flex-col rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm">
              <BudgetAlertsPanel month={month} currency={currency} />
            </section>
          </div>

          <GoalsSummaryPanel />
        </div>
      )}
    </section>
  )
}
