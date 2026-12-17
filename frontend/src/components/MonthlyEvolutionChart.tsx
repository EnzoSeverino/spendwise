import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import type { EvolutionPoint } from '../api/dashboard'
import { currencyPrefix, formatARS, formatCompactMoney, type CurrencyCode } from '../lib/format'
import { monthLabel } from '../lib/months'
import { usePrefersReducedMotion } from '../lib/motion'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

interface ChartPoint extends EvolutionPoint {
  /** Short axis label, e.g. `Jul`. */
  label: string
  /** Full tooltip title, e.g. `Julio 2026`. */
  title: string
}

function shortMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const label = new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(
    new Date(year, monthNumber - 1, 1),
  )
  return label.replace(/\./g, '').replace(/^\w/, (letter) => letter.toUpperCase())
}

function EvolutionTooltip({
  active,
  payload,
  hidden,
  currency,
}: TooltipContentProps & { hidden: boolean; currency: CurrencyCode }) {
  if (!active || payload === undefined || payload.length === 0) return null
  const point = payload[0].payload as ChartPoint
  const prefix = currencyPrefix(currency)
  return (
    <div className="sw-popover-in rounded-lg bg-[#2C303B] px-3.5 py-2.5 shadow-lg">
      <p className="text-[12px] font-semibold text-[#C0C1FF]">{point.title}</p>
      <p className="mt-1.5 flex items-center gap-1.5 text-[12px] tabular-nums text-[#EEF0FF]">
        <span className="h-2 w-2 rounded-full bg-[#4EDEA3]" />
        Ingresos
        <span className="ml-4 font-semibold">
          {prefix} {hidden ? MASKED_AMOUNT : formatARS(point.income)}
        </span>
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-[12px] tabular-nums text-[#EEF0FF]">
        <span className="h-2 w-2 rounded-full bg-[#C0C1FF]" />
        Gastos
        <span className="ml-4 font-semibold">
          {prefix} {hidden ? MASKED_AMOUNT : formatARS(point.expense)}
        </span>
      </p>
    </div>
  )
}

interface MonthlyEvolutionChartProps {
  series: EvolutionPoint[]
  currency?: CurrencyCode
}

/** Income-vs-expense area chart (DESIGN.md §2.6): pure presentation, no fetching. */
export function MonthlyEvolutionChart({
  series,
  currency = 'ARS',
}: MonthlyEvolutionChartProps) {
  const { hidden } = usePrivacy()
  const reducedMotion = usePrefersReducedMotion()
  const data: ChartPoint[] = series.map((point) => ({
    ...point,
    label: shortMonth(point.month),
    title: monthLabel(point.month),
  }))

  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-[12px] font-medium text-[#464554]">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#00885D]" />
          Ingresos
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#6063EE]" />
          Gastos
        </span>
      </div>
      <div className="h-52 w-full md:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="evolutionIncomeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00885D" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#00885D" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="evolutionExpenseFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6063EE" stopOpacity={0.18} />
                <stop offset="100%" stopColor="#6063EE" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#E5E7F6" strokeDasharray="4 4" vertical={false} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#464554' }}
              padding={{ left: 8, right: 8 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fontSize: 12, fill: '#464554', style: { fontVariantNumeric: 'tabular-nums' } }}
              tickFormatter={(value: number) =>
                hidden ? MASKED_AMOUNT : formatCompactMoney(value, currency)
              }
              domain={[0, 'auto']}
              width={54}
            />
            <Tooltip
              content={(props) => (
                <EvolutionTooltip {...props} hidden={hidden} currency={currency} />
              )}
              cursor={{ stroke: '#C7C4D7', strokeDasharray: '3 3' }}
            />
            <Area
              type="monotone"
              dataKey="income"
              stroke="#00885D"
              strokeWidth={2.5}
              fill="url(#evolutionIncomeFill)"
              activeDot={{ r: 5, fill: '#00885D', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={!reducedMotion}
              animationDuration={750}
              animationEasing="ease-out"
            />
            <Area
              type="monotone"
              dataKey="expense"
              stroke="#6063EE"
              strokeWidth={2.5}
              fill="url(#evolutionExpenseFill)"
              activeDot={{ r: 5, fill: '#6063EE', stroke: '#FFFFFF', strokeWidth: 2 }}
              isAnimationActive={!reducedMotion}
              animationDuration={750}
              animationEasing="ease-out"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
