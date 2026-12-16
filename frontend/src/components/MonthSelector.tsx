import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthLabel } from '../lib/months'

function shiftMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split('-').map(Number)
  const shifted = new Date(year, monthNumber - 1 + delta, 1)
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`
}

function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

interface MonthSelectorProps {
  /** Selected calendar month as `YYYY-MM`. */
  month: string
  onChange: (month: string) => void
}

const BUTTON_CLASSES =
  'flex h-11 w-11 md:h-7 md:w-7 items-center justify-center rounded-full text-[#464554] transition-colors hover:bg-[#F2F3FF] hover:text-[#171B26] focus-visible:ring-2 focus-visible:ring-[#6366F1] disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-[#464554]'

/** §5.7 month pill: last twelve months, never into the future (D9). */
export function MonthSelector({ month, onChange }: MonthSelectorProps) {
  const latest = currentMonth()
  const earliest = shiftMonth(latest, -11)
  const canGoBack = month > earliest
  const canGoForward = month < latest

  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-[#C7C4D7]/60 bg-white px-1.5 py-1 shadow-sm">
      <button
        type="button"
        aria-label="Mes anterior"
        disabled={!canGoBack}
        onClick={() => canGoBack && onChange(shiftMonth(month, -1))}
        className={BUTTON_CLASSES}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span className="min-w-[124px] text-center text-[14px] font-semibold text-[#171B26]">
        {monthLabel(month)}
      </span>
      <button
        type="button"
        aria-label="Mes siguiente"
        disabled={!canGoForward}
        onClick={() => canGoForward && onChange(shiftMonth(month, 1))}
        className={BUTTON_CLASSES}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  )
}
