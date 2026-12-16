export function formatARS(amount: number | string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  const fractionDigits = Number.isInteger(value) ? 0 : 2
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** es-AR day-month-year like `14 Dic 2026` (design D11) — no clock, BR-17 stores a DATE. */
export function formatTransactionDate(iso: string): string {
  // Parse as a local date: `new Date("2026-12-14")` would read as UTC midnight.
  const [year, month, day] = iso.split('-').map(Number)
  const parts = new Intl.DateTimeFormat('es-AR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(new Date(year, month - 1, day))
  const part = (type: string) => parts.find((piece) => piece.type === type)?.value ?? ''
  // Intl renders "14 de dic de 2026"; DESIGN.md §5.6 shows "14 Dic 2026".
  const monthLabel = part('month').replace(/\./g, '')
  return `${part('day')} ${monthLabel.charAt(0).toUpperCase()}${monthLabel.slice(1)} ${part('year')}`
}

/** Signed es-AR variation for pills, e.g. `+8,4` / `-4,2` — the pill adds `%`. */
export function formatVariation(value: number): string {
  const magnitude = new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(Math.abs(value))
  const sign = value > 0 ? '+' : value < 0 ? '-' : ''
  return `${sign}${magnitude}`
}

/** Compact ARS tick label for chart axes (DESIGN.md §3.3: `$350k`, `$1,4M`). */
export function formatCompactARS(value: number): string {
  const sign = value < 0 ? '-' : ''
  const magnitude = Math.abs(value)
  const oneDecimal = (amount: number) =>
    new Intl.NumberFormat('es-AR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(amount)
  if (magnitude >= 1_000_000) {
    return `${sign}$${oneDecimal(magnitude / 1_000_000)}M`
  }
  if (magnitude >= 1_000) {
    return `${sign}$${Math.round(magnitude / 1_000)}k`
  }
  return `${sign}$${Math.round(magnitude)}`
}
