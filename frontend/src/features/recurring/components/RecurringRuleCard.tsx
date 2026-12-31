import { Pause, Pencil, Play, Trash2 } from 'lucide-react'
import { CategoryIcon } from '@/shared/ui/atoms/CategoryIcon'
import { AccountBadge } from '@/shared/ui/molecules/AccountBadge'
import { FREQUENCY_LABELS, formatRecurringDate } from '../domain/recurring.helpers'
import type { RecurringRule } from '../domain/recurring.types'

interface RecurringRuleCardProps {
  rule: RecurringRule
  hidden: boolean
  isDemo: boolean
  isRunPending: boolean
  isTogglePending: boolean
  displayMoney: (value: number, currency?: string) => string
  onRunNow: (rule: RecurringRule) => void
  onToggle: (rule: RecurringRule) => void
  onEdit: (rule: RecurringRule) => void
  onDelete: (rule: RecurringRule) => void
}

export function RecurringRuleCard({
  rule,
  hidden,
  isDemo,
  isRunPending,
  isTogglePending,
  displayMoney,
  onRunNow,
  onToggle,
  onEdit,
  onDelete,
}: RecurringRuleCardProps) {
  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-sm transition-opacity ${
        rule.is_active ? 'border-[#C7C4D7]/40' : 'border-[#C7C4D7]/30 opacity-75'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <CategoryIcon
            iconKey={rule.category.icon_key}
            color={rule.category.color}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-display text-base font-semibold text-[#171B26]">
                {rule.description}
              </h2>
              <span className="rounded-full bg-[#EBEDFC] px-2 py-0.5 text-[11px] font-semibold text-[#4648D4]">
                {FREQUENCY_LABELS[rule.frequency]}
              </span>
              {!rule.is_active && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#464554]">
                  Pausada
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#464554]">
              <span>{rule.category.name}</span>
              <span>•</span>
              <AccountBadge name={rule.account.name} iconKey={rule.account.icon_key} />
            </div>
          </div>
        </div>

        <div className="shrink-0 text-right">
          <p
            className={`font-display text-lg font-semibold tabular-nums ${
              !hidden && rule.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
            }`}
          >
            {rule.type === 'income' ? '+' : '-'}
            {displayMoney(rule.amount, rule.currency)}
          </p>
          {rule.frequency !== 'monthly' && (
            <p className="text-[11px] tabular-nums text-[#767586]">
              ~{displayMoney(rule.monthly_equivalent, rule.currency)}/mes
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#C7C4D7]/30 pt-3">
        <div className="text-xs">
          <span
            className={
              rule.due_count > 0 ? 'font-semibold text-[#B45309]' : 'text-[#464554]'
            }
          >
            Próximo: {formatRecurringDate(rule.next_run_date)}
          </span>
          {rule.due_count > 0 && (
            <span className="ml-2 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
              {rule.due_count} pendiente{rule.due_count === 1 ? '' : 's'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {rule.is_active && (
            <button
              type="button"
              onClick={() => onRunNow(rule)}
              disabled={isRunPending || isDemo}
              title={isDemo ? 'No disponible en modo demo' : 'Registrar movimiento ahora'}
              className="rounded-lg border border-[#4648D4]/40 bg-[#E1E0FF]/50 px-2.5 py-1.5 text-xs font-semibold text-[#4648D4] hover:bg-[#E1E0FF] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Registrar ahora
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggle(rule)}
            disabled={isTogglePending || isDemo}
            aria-label={rule.is_active ? `Pausar ${rule.description}` : `Reanudar ${rule.description}`}
            title={rule.is_active ? 'Pausar' : 'Reanudar'}
            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {rule.is_active ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button
            type="button"
            onClick={() => onEdit(rule)}
            aria-label={`Editar ${rule.description}`}
            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
          >
            <Pencil size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(rule)}
            aria-label={`Eliminar ${rule.description}`}
            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/50 hover:text-[#BA1A1A]"
          >
            <Trash2 size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  )
}
