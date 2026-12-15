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
