import type { CSSProperties } from 'react'
import type { Budget, BudgetStatus } from '../api/budgets'
import { currencyPrefix, formatARS } from '../lib/format'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'
import { CategoryIcon } from './CategoryIcon'

/** §5.5 threshold table: bar fills by state. */
const STATUS_FILLS: Record<BudgetStatus, string> = {
  ok: '#4648D4',
  warning: '#F59E0B',
  exceeded: '#BA1A1A',
}

/** §5.5 threshold table: spent-amount color by state. */
const SPENT_COLORS: Record<BudgetStatus, string> = {
  ok: '#171B26',
  warning: '#92400E',
  exceeded: '#BA1A1A',
}

/** §5.5 threshold table: `CategoryIcon` tint by state (default keeps the category color). */
const ICON_TONES: Record<BudgetStatus, CSSProperties> = {
  ok: {},
  warning: { backgroundColor: '#FEF3C7', color: '#D97706' },
  exceeded: { backgroundColor: 'rgba(255, 218, 214, 0.6)', color: '#BA1A1A' },
}

const ALERT_PILL_CLASSES: Record<'warning' | 'exceeded', string> = {
  warning: 'bg-[#FEF3C7] text-[#92400E]',
  exceeded: 'bg-[#FFDAD6] text-[#93000A]',
}

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

/** es-AR percentage like `85` / `81,7` (the pill adds `% alcanzado`). */
function formatPercentage(value: number): string {
  return PERCENT_FORMATTER.format(value)
}

interface BudgetProgressBarProps {
  /** The wire `Budget`'s pieces (D10): no fetching, no month state. */
  budget: Budget
}

/** DESIGN.md §5.5 semantic progress row, shared by both surfaces (D10). */
export function BudgetProgressBar({ budget }: BudgetProgressBarProps) {
  const { hidden } = usePrivacy()
  const { category, limit_amount, spent_amount, percentage, status, currency } = budget
  const prefix = currencyPrefix(currency)

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <CategoryIcon
            iconKey={category.icon_key}
            color={category.color}
            size="sm"
            style={{ borderRadius: '0.5rem', ...ICON_TONES[status] }}
          />
          <span className="min-w-0 truncate text-[14px] font-semibold text-[#171B26]">
            {category.name}
          </span>
          {currency === 'USD' && (
            <span className="shrink-0 rounded bg-[#6FFBBE]/50 px-1.5 py-0.5 text-[10px] font-semibold text-[#006C49]">
              USD
            </span>
          )}
          {status !== 'ok' && (
            <span
              className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums ${ALERT_PILL_CLASSES[status]}`}
            >
              {status === 'warning'
                ? `${formatPercentage(percentage)}% alcanzado`
                : 'Excedido'}
            </span>
          )}
        </div>
        <p className="shrink-0 whitespace-nowrap text-[13px] tabular-nums text-[#171B26]">
          <strong
            className="tabular-nums"
            style={hidden ? undefined : { color: SPENT_COLORS[status] }}
          >
            {prefix} {hidden ? MASKED_AMOUNT : formatARS(spent_amount)}
          </strong>{' '}
          / {prefix} {hidden ? MASKED_AMOUNT : formatARS(limit_amount)}
        </p>
      </div>
      <div
        role="progressbar"
        aria-valuenow={Math.round(percentage)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`Presupuesto de ${category.name}: ${formatPercentage(percentage)}% usado`}
        className="h-2 w-full overflow-hidden rounded-full bg-[#EBEDFC]"
      >
        <div
          className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
          style={{
            width: `${Math.min(percentage, 100)}%`,
            backgroundColor: STATUS_FILLS[status],
          }}
        />
      </div>
    </div>
  )
}
