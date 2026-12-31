import { Calendar, CheckCircle2, History, Pencil, Trash2 } from 'lucide-react'
import { GoalIcon } from '@/shared/ui/atoms/GoalIcon'
import { formatGoalDate } from '../domain/goal.helpers'
import { GOAL_STATUS_BADGES, type GoalContributionKind, type SavingsGoal } from '../domain/goal.types'

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

interface GoalCardProps {
  goal: SavingsGoal
  displayMoney: (value: number, currency?: string) => string
  onEdit: (goal: SavingsGoal) => void
  onDelete: (goal: SavingsGoal) => void
  onContribute: (goalId: string, kind: GoalContributionKind) => void
}

export function GoalCard({ goal, displayMoney, onEdit, onDelete, onContribute }: GoalCardProps) {
  const badge = GOAL_STATUS_BADGES[goal.status]
  const barColor = goal.status === 'completed' ? '#006C49' : goal.color

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${goal.color}1A`, color: goal.color }}
            >
              <GoalIcon iconKey={goal.icon_key} size={22} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-[#171B26]">
                {goal.name}
              </h2>
              <span
                className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
              >
                {goal.status === 'completed' && <CheckCircle2 size={12} aria-hidden="true" />}
                {badge.label}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(goal)}
              aria-label={`Editar ${goal.name}`}
              className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
            >
              <Pencil size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(goal)}
              aria-label={`Eliminar ${goal.name}`}
              className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/50 hover:text-[#BA1A1A]"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {goal.notes !== null && (
          <p className="mt-3 line-clamp-2 text-xs text-[#464554]">{goal.notes}</p>
        )}

        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold tabular-nums text-[#171B26]">
              {displayMoney(goal.current_amount, goal.currency)}
            </span>
            <span className="text-xs tabular-nums text-[#464554]">
              de {displayMoney(goal.target_amount, goal.currency)}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={Math.min(100, Math.round(goal.percentage))}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progreso de ${goal.name}`}
            className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EBEDFC]"
          >
            <div
              className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
              style={{
                width: `${Math.min(100, goal.percentage)}%`,
                backgroundColor: barColor,
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-[#464554]">
            <span className="font-semibold tabular-nums text-[#171B26]">
              {PERCENT_FORMATTER.format(goal.percentage)}%
            </span>
            {goal.remaining_amount > 0 ? (
              <span className="tabular-nums">
                Faltan {displayMoney(goal.remaining_amount, goal.currency)}
              </span>
            ) : (
              <span className="font-medium text-[#006C49]">Objetivo alcanzado</span>
            )}
          </div>
        </div>

        {(goal.target_date !== null || goal.monthly_suggested !== null) && (
          <div className="mt-3 space-y-1 rounded-lg bg-[#F8F8FF] px-3 py-2 text-xs text-[#464554]">
            {goal.target_date !== null && (
              <p className="flex items-center gap-1.5">
                <Calendar size={13} aria-hidden="true" className="text-[#4648D4]" />
                Fecha objetivo: {formatGoalDate(goal.target_date)}
              </p>
            )}
            {goal.monthly_suggested !== null && (
              <p>
                Sugerido:{' '}
                <strong className="tabular-nums text-[#171B26]">
                  {displayMoney(goal.monthly_suggested, goal.currency)}/mes
                </strong>
              </p>
            )}
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center gap-2 border-t border-[#C7C4D7]/40 pt-4">
        <button
          type="button"
          onClick={() => onContribute(goal.id, 'deposit')}
          className="flex-1 rounded-lg bg-[#4648D4] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6063EE]"
        >
          Aportar
        </button>
        <button
          type="button"
          onClick={() => onContribute(goal.id, 'withdraw')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7C4D7]/70 bg-white px-3 py-2 text-xs font-semibold text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
        >
          <History size={13} aria-hidden="true" />
          Movimientos
          {goal.contributions_count > 0 && (
            <span className="rounded-full bg-[#EBEDFC] px-1.5 py-0.5 text-[10px] font-semibold text-[#4648D4]">
              {goal.contributions_count}
            </span>
          )}
        </button>
      </div>
    </article>
  )
}
