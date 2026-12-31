/** Shared es-AR month helpers extracted from the Transactions screen (D9). */

export interface MonthOption {
  /** Calendar month as `YYYY-MM`. */
  value: string
  label: string
}

const MONTH_LABEL_FORMATTER = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
})

export function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

/** `2026-12` → `Diciembre 2026` (§5.7 month labels). */
export function monthLabel(month: string): string {
  if (!month) return ''
  const [year, monthNumber] = month.split('-').map(Number)
  if (!Number.isInteger(year) || !Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return month
  }
  return MONTH_LABEL_FORMATTER.format(new Date(year, monthNumber - 1, 1))
    .replace(' de ', ' ')
    .replace(/^\w/, (letter) => letter.toUpperCase())
}

/** Last `limit` calendar months, newest first (design D12 / §5.7 month options). */
export function monthOptions(limit: number): MonthOption[] {
  const options: MonthOption[] = []
  const now = new Date()
  for (let offset = 0; offset < limit; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    options.push({ value, label: monthLabel(value) })
  }
  return options
}
