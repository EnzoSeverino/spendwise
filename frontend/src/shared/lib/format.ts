export type CurrencyCode = 'ARS' | 'USD'

const ARS_INT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const ARS_DECIMAL_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const ONE_DECIMAL_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

const TX_DATE_FORMATTER = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export function formatARS(amount: number | string): string {
  if (amount === '') return '0'
  const value = typeof amount === 'string' ? Number(amount) : amount
  if (!Number.isFinite(value)) return '0'
  return (Number.isInteger(value) ? ARS_INT_FORMATTER : ARS_DECIMAL_FORMATTER).format(value)
}

/** es-AR day-month-year like `14 Dic 2026` (design D11) — no clock, BR-17 stores a DATE. */
export function formatTransactionDate(iso: string): string {
  if (!iso) return ''
  // Parse as a local date: `new Date("2026-12-14")` would read as UTC midnight.
  const [year, month, day] = iso.split('-').map(Number)
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > 31) {
    return iso
  }
  const parts = TX_DATE_FORMATTER.formatToParts(new Date(year, month - 1, day))
  const part = (type: string) => parts.find((piece) => piece.type === type)?.value ?? ''
  // Intl renders "14 de dic de 2026"; DESIGN.md §5.6 shows "14 Dic 2026".
  const monthLabel = part('month').replace(/\./g, '')
  return `${part('day')} ${monthLabel.charAt(0).toUpperCase()}${monthLabel.slice(1)} ${part('year')}`
}

/** Signed es-AR variation for pills, e.g. `+8,4` / `-4,2` — the pill adds `%`. */
export function formatVariation(value: number): string {
  const magnitude = ONE_DECIMAL_FORMATTER.format(Math.abs(value))
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${magnitude}`
}

export function currencyPrefix(currency?: string): string {
  return currency === 'USD' ? 'US$' : '$'
}

export function currencyInputLabel(currency?: string): string {
  return currency === 'USD' ? 'USD US$' : 'ARS $'
}

export function formatMoney(amount: number | string, currency: string = 'ARS'): string {
  return `${currencyPrefix(currency)} ${formatARS(amount)}`
}

/** Compact ARS/USD tick label for chart axes (DESIGN.md §3.3: `$350k`, `US$ 1,4M`). */
export function formatCompactMoney(value: number, currency: string = 'ARS'): string {
  const sign = value < 0 ? '-' : ''
  const prefix = currency === 'USD' ? 'US$' : '$'
  const magnitude = Math.abs(value)
  if (magnitude >= 1_000_000) {
    return `${sign}${prefix}${ONE_DECIMAL_FORMATTER.format(magnitude / 1_000_000)}M`
  }
  if (magnitude >= 1_000) {
    return `${sign}${prefix}${Math.round(magnitude / 1_000)}k`
  }
  return `${sign}${prefix}${Math.round(magnitude)}`
}

/** Compact ARS tick label for chart axes (DESIGN.md §3.3: `$350k`, `$1,4M`). */
export function formatCompactARS(value: number): string {
  return formatCompactMoney(value, 'ARS')
}
