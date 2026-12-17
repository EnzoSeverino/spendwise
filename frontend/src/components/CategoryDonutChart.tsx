import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipContentProps } from 'recharts'
import type { CategoryDistributionItem } from '../api/dashboard'
import { currencyPrefix, formatARS, type CurrencyCode } from '../lib/format'
import { usePrefersReducedMotion } from '../lib/motion'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

/** Ordered §2.6 segment palette; slices beyond the eighth wrap around. */
const PALETTE = ['#4648D4', '#6B38D4', '#00885D', '#8455EF', '#C0C1FF', '#4EDEA3', '#F59E0B', '#94A3B8']

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 })

function formatPercentage(percentage: number): string {
  return `${PERCENT_FORMATTER.format(percentage)}%`
}

function DonutTooltip({
  active,
  payload,
  hidden,
  currency,
}: TooltipContentProps & { hidden: boolean; currency: CurrencyCode }) {
  if (!active || payload === undefined || payload.length === 0) return null
  const item = payload[0].payload as CategoryDistributionItem
  const prefix = currencyPrefix(currency)
  return (
    <div className="sw-popover-in rounded-lg bg-[#2C303B] px-3 py-2 shadow-lg">
      <p className="text-[12px] font-semibold text-[#EEF0FF]">{item.name}</p>
      <p className="mt-1 text-[12px] tabular-nums text-[#C0C1FF]">
        {prefix} {hidden ? MASKED_AMOUNT : formatARS(item.amount)} ({formatPercentage(item.percentage)})
      </p>
    </div>
  )
}

interface CategoryDonutChartProps {
  items: CategoryDistributionItem[]
  /** The month's expense total, centered in the ring. */
  total: number
  currency?: CurrencyCode
}

/** Expense distribution donut (DESIGN.md §2.6): pure presentation, no fetching. */
export function CategoryDonutChart({
  items,
  total,
  currency = 'ARS',
}: CategoryDonutChartProps) {
  const { hidden } = usePrivacy()
  const reducedMotion = usePrefersReducedMotion()
  const prefix = currencyPrefix(currency)

  return (
    <div>
      {items.length === 0 ? (
        <div className="flex h-44 items-center justify-center">
          <p className="max-w-[200px] text-center text-[13px] text-[#464554]">
            No hay gastos para distribuir en este mes
          </p>
        </div>
      ) : (
        <div className="mx-auto h-44 w-44">
          <div className="relative h-full w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={items}
                  dataKey="amount"
                  nameKey="name"
                  innerRadius={68}
                  outerRadius={88}
                  stroke="#FFFFFF"
                  strokeWidth={1}
                  isAnimationActive={!reducedMotion}
                  animationDuration={750}
                  animationEasing="ease-out"
                >
                  {items.map((item, index) => (
                    <Cell key={item.category_id} fill={PALETTE[index % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  content={(props) => <DonutTooltip {...props} hidden={hidden} currency={currency} />}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-[12px] text-[#464554]">Total</p>
              <p className="whitespace-nowrap font-display text-lg font-bold tabular-nums text-[#171B26]">
                {prefix} {hidden ? MASKED_AMOUNT : formatARS(total)}
              </p>
            </div>
          </div>
        </div>
      )}

      {items.length > 0 && (
        // One column on narrow mobile (prevents category truncation) and at lg
        // (4/12 panel); two columns on sm–md stacked panels.
        <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-1">
          {items.map((item, index) => (
            <div key={item.category_id} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: PALETTE[index % PALETTE.length] }}
                />
                <span className="truncate text-[12px] font-medium text-[#171B26]">{item.name}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap text-[12px] tabular-nums text-[#464554]">
                <span className="font-medium text-[#171B26]">
                  {prefix} {hidden ? MASKED_AMOUNT : formatARS(item.amount)}
                </span>{' '}
                <span className="font-semibold">· {formatPercentage(item.percentage)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
