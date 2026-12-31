export const GOAL_ICON_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'piggy-bank', label: 'Ahorro' },
  { key: 'shield-check', label: 'Emergencia' },
  { key: 'plane', label: 'Viaje' },
  { key: 'home', label: 'Vivienda' },
  { key: 'car', label: 'Vehículo' },
  { key: 'laptop', label: 'Tecnología' },
  { key: 'graduation-cap', label: 'Estudios' },
  { key: 'heart-pulse', label: 'Salud' },
  { key: 'gift', label: 'Regalo' },
  { key: 'sparkles', label: 'Otro objetivo' },
]

export const GOAL_COLOR_PRESETS: string[] = [
  '#4648D4',
  '#006C49',
  '#6B38D4',
  '#D97706',
  '#0284C7',
  '#BE185D',
  '#0F766E',
  '#464554',
]

const MONTH_DATE_FORMATTER = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

/** Format a YYYY-MM-DD date string without UTC timezone drift. */
export function formatGoalDate(iso: string): string {
  const [yearText, monthText, dayText] = iso.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return iso
  }
  return MONTH_DATE_FORMATTER.format(new Date(year, month - 1, day))
}

export function todayLocalIso(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
