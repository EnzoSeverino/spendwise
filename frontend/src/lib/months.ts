/** Shared es-AR month helpers extracted from the Transactions screen (D9). */

export interface MonthOption {
  /** Calendar month as `YYYY-MM`. */
  value: string
  label: string
}

/** `2026-12` → `Diciembre 2026` (§5.7 month labels). */
export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' })
    .format(new Date(year, monthNumber - 1, 1))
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
