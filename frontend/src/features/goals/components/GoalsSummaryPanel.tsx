import { Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import { currencyPrefix, formatMoney } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { GoalIcon } from '@/shared/ui/atoms/GoalIcon'
import { useGoals } from '../application/useGoals'

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

export function GoalsSummaryPanel() {
  const { hidden } = usePrivacy()
  const goals = useGoals()

  if (goals.isLoading && goals.data === undefined) {
    return (
      <section
        aria-label="Cargando metas de ahorro"
        aria-busy="true"
        className="rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm"
      >
        <div className="h-5 w-40 animate-pulse rounded bg-[#EBEDFC]" />
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3 animate-pulse">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-20 rounded-xl bg-[#F8F8FF]" />
          ))}
        </div>
      </section>
    )
  }

  const allGoals = goals.data ?? []
  if (allGoals.length === 0) {
    return null
  }

  const visibleGoals = allGoals.slice(0, 3)

  return (
    <section
      aria-labelledby="dashboard-goals-heading"
      className="rounded-xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E1E0FF]/70 text-[#4648D4]">
            <Target size={18} aria-hidden="true" />
          </span>
          <div>
            <h2
              id="dashboard-goals-heading"
              className="font-display text-lg font-semibold text-[#171B26]"
            >
              Metas de ahorro
            </h2>
            <p className="text-[12px] text-[#464554]">Seguimiento rápido de tus objetivos activos</p>
          </div>
        </div>
        <Link to="/goals" className="text-[14px] font-semibold text-[#4648D4] hover:underline">
          Ver todas
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {visibleGoals.map((goal) => {
          const barColor = goal.status === 'completed' ? '#006C49' : goal.color
          return (
            <article
              key={goal.id}
              className="rounded-xl border border-[#C7C4D7]/40 bg-[#FAF8FF] p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{ backgroundColor: `${goal.color}1A`, color: goal.color }}
                  >
                    <GoalIcon iconKey={goal.icon_key} size={16} />
                  </span>
                  <h3 className="truncate text-sm font-semibold text-[#171B26]">{goal.name}</h3>
                </div>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-[#4648D4]">
                  {PERCENT_FORMATTER.format(goal.percentage)}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuenow={Math.min(100, Math.round(goal.percentage))}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Progreso de ${goal.name}`}
                className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EBEDFC]"
              >
                <div
                  className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
                  style={{
                    width: `${Math.min(100, goal.percentage)}%`,
                    backgroundColor: barColor,
                  }}
                />
              </div>

              <p className="mt-2 text-xs tabular-nums text-[#464554]">
                <strong className="text-[#171B26]">
                  {hidden
                    ? `${currencyPrefix(goal.currency)} ${MASKED_AMOUNT}`
                    : formatMoney(goal.current_amount, goal.currency)}
                </strong>{' '}
                /{' '}
                {hidden
                  ? `${currencyPrefix(goal.currency)} ${MASKED_AMOUNT}`
                  : formatMoney(goal.target_amount, goal.currency)}
              </p>
            </article>
          )
        })}
      </div>
    </section>
  )
}
