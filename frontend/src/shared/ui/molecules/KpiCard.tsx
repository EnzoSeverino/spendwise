import type { LucideIcon } from 'lucide-react'
import { currencyPrefix, formatARS, formatVariation, type CurrencyCode } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'

export type KpiFooter =
  | { kind: 'accounts'; count: number }
  | {
      kind: 'variation'
      /** BR-23 signed percentage; `null` when the previous month had no data. */
      variation: number | null
      /** D3: up is favorable for income/savings, down for expenses. */
      favorableDirection: 'up' | 'down'
    }

export interface KpiCardProps {
  label: string
  icon: LucideIcon
  /** 32×32 tinted icon box classes (§5.2). */
  iconClassName: string
  amount: number
  currency?: CurrencyCode
  footer: KpiFooter
}

const PILL_BASE = 'mt-2 inline-flex rounded-full px-2 py-0.5 text-[12px] font-semibold tabular-nums'
const PILL_FAVORABLE = 'bg-[#6FFBBE]/50 text-[#006C49]'
const PILL_UNFAVORABLE = 'bg-[#FFDAD6]/70 text-[#93000A]'
const PILL_NEUTRAL = 'bg-[#EBEDFC] text-[#464554]'

function VariationPill({ variation, favorableDirection }: Extract<KpiFooter, { kind: 'variation' }>) {
  if (variation === null) {
    return <p className={`${PILL_BASE} ${PILL_NEUTRAL}`}>Sin datos mes ant.</p>
  }
  if (variation === 0) {
    return (
      <p className={`${PILL_BASE} ${PILL_NEUTRAL}`}>{formatVariation(variation)}% vs mes anterior</p>
    )
  }
  const favorable =
    (favorableDirection === 'up' && variation > 0) ||
    (favorableDirection === 'down' && variation < 0)
  return (
    <p className={`${PILL_BASE} ${favorable ? PILL_FAVORABLE : PILL_UNFAVORABLE}`}>
      {formatVariation(variation)}% vs mes anterior
    </p>
  )
}

/** Monthly metric card (DESIGN.md §5.2): one component, four configured instances. */
export function KpiCard({
  label,
  icon: Icon,
  iconClassName,
  amount,
  currency = 'ARS',
  footer,
}: KpiCardProps) {
  const { hidden } = usePrivacy()
  const negative = amount < 0
  const prefix = currencyPrefix(currency)
  return (
    <article className="rounded-xl border border-[#C7C4D7]/50 bg-white p-5 shadow-sm transition-colors hover:border-[#C7C4D7]">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[14px] font-medium text-[#464554]">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconClassName}`}>
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>
      <p
        className={`whitespace-nowrap font-display text-2xl font-bold tabular-nums ${
          !hidden && negative ? 'text-[#BA1A1A]' : 'text-[#171B26]'
        }`}
      >
        {hidden
          ? `${prefix} ${MASKED_AMOUNT}`
          : `${negative ? '-' : ''} ${prefix} ${formatARS(Math.abs(amount))}`}
      </p>
      {footer.kind === 'accounts' ? (
        <p className="mt-2 text-[13px] text-[#464554]">
          En {footer.count} {footer.count === 1 ? 'cuenta activa' : 'cuentas activas'}
        </p>
      ) : (
        <VariationPill {...footer} />
      )}
    </article>
  )
}
