import { AlertTriangle, Info, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { errorMessage } from '@/shared/lib/errors'
import { formatMoney, type CurrencyCode } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { useDashboardInsights } from '../application/useDashboard'
import type { DashboardInsight, InsightTone } from '../domain/dashboard.types'

const TONE_STYLES: Record<InsightTone, { container: string; iconBg: string; badge: string }> = {
  alert: {
    container: 'border-[#F5C6CC] bg-[#FFF5F6]',
    iconBg: 'bg-[#BA1A1A]/10 text-[#BA1A1A]',
    badge: 'bg-[#BA1A1A]/10 text-[#BA1A1A]',
  },
  warning: {
    container: 'border-[#F4D9A0] bg-[#FFFBEB]',
    iconBg: 'bg-[#B45309]/10 text-[#B45309]',
    badge: 'bg-[#B45309]/10 text-[#92400E]',
  },
  positive: {
    container: 'border-[#A7F3D0] bg-[#ECFDF5]',
    iconBg: 'bg-[#006C49]/10 text-[#006C49]',
    badge: 'bg-[#006C49]/10 text-[#006C49]',
  },
  info: {
    container: 'border-[#C7C4D7]/70 bg-[#F8F8FF]',
    iconBg: 'bg-[#4648D4]/10 text-[#4648D4]',
    badge: 'bg-[#E1E0FF] text-[#4648D4]',
  },
}

function InsightIcon({ insight }: { insight: DashboardInsight }) {
  if (insight.tone === 'alert' || insight.kind === 'budget_pace') {
    return <AlertTriangle className="h-4 w-4" aria-hidden="true" />
  }
  if (insight.kind === 'category_spike') {
    return <TrendingUp className="h-4 w-4" aria-hidden="true" />
  }
  if (insight.kind === 'category_drop') {
    return <TrendingDown className="h-4 w-4" aria-hidden="true" />
  }
  if (insight.kind === 'savings_rate') {
    return <Sparkles className="h-4 w-4" aria-hidden="true" />
  }
  return <Info className="h-4 w-4" aria-hidden="true" />
}

export function DashboardInsightsPanel({
  month,
  currency = 'ARS',
}: {
  month: string
  currency?: CurrencyCode
}) {
  const { hidden } = usePrivacy()
  const insights = useDashboardInsights(month, currency)

  if (insights.isLoading && insights.data === undefined) {
    return (
      <section
        aria-label="Cargando análisis del mes"
        aria-busy="true"
        className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm"
      >
        <div className="flex items-center gap-2">
          <div className="h-5 w-5 animate-pulse rounded bg-[#EBEDFC]" />
          <div className="h-5 w-44 animate-pulse rounded bg-[#EBEDFC]" />
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {[0, 1].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-lg border border-[#C7C4D7]/40 bg-[#F8F8FF]"
            />
          ))}
        </div>
      </section>
    )
  }

  if (insights.isError && insights.data === undefined) {
    return (
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C7C4D7]/50 bg-white px-5 py-3.5 text-[13px] text-[#464554] shadow-sm">
        <span>No pudimos calcular los insights del mes: {errorMessage(insights.error)}</span>
        <button
          type="button"
          onClick={() => void insights.refetch()}
          className="cursor-pointer rounded-md border border-[#C7C4D7] bg-white px-3 py-1.5 text-[12px] font-medium text-[#171B26] hover:bg-[#F2F3FF]"
        >
          Reintentar
        </button>
      </section>
    )
  }

  const items = insights.data?.items ?? []
  if (items.length === 0) {
    return null
  }

  return (
    <section
      aria-labelledby="dashboard-insights-heading"
      className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E1E0FF]/70 text-[#4648D4]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="dashboard-insights-heading"
              className="font-display text-[15px] font-semibold text-[#171B26]"
            >
              Análisis inteligente del mes
            </h2>
            <p className="text-[12px] text-[#464554]">
              Señales automáticas comparadas contra tu historial reciente
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {items.map((insight) => {
          const style = TONE_STYLES[insight.tone]
          return (
            <article
              key={insight.id}
              className={`flex items-start gap-3 rounded-lg border px-4 py-3 ${style.container}`}
            >
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}
              >
                <InsightIcon insight={insight} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[13px] font-semibold text-[#171B26]">{insight.title}</h3>
                  {insight.amount !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${style.badge}`}
                    >
                      {hidden ? MASKED_AMOUNT : formatMoney(insight.amount, currency)}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[12px] leading-relaxed text-[#464554]">
                  {insight.description}
                </p>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
