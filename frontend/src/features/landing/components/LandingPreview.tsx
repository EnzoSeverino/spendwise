import { AlertTriangle } from 'lucide-react'
import { CategoryDonutChart } from '@/features/dashboard/components/CategoryDonutChart'
import { MonthlyEvolutionChart } from '@/features/dashboard/components/MonthlyEvolutionChart'
import { formatARS } from '@/shared/lib/format'
import {
  LANDING_DONUT_ITEMS,
  LANDING_DONUT_TOTAL,
  LANDING_KPIS,
  landingEvolution,
} from '../data/landing-data'

const ALERT_COPY = 'Alerta: alcanzaste el 85% de tu presupuesto de Ocio'

/** §6.1.3: floating light preview with mini KPIs, charts and the alert card. */
export function LandingPreview() {
  return (
    <div className="relative z-20 mx-auto -mt-20 max-w-6xl px-4 sm:px-6 md:-mt-36">
      <div
        style={{ animationDelay: '220ms' }}
        className="sw-preview-in rounded-2xl border border-[#C7C4D7]/50 bg-white p-4 shadow-2xl sm:p-6 md:p-8 md:pb-14"
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {LANDING_KPIS.map((kpi) => (
            <div key={kpi.label} className="min-w-0 rounded-xl bg-[#F2F3FF]/60 p-3 sm:p-4">
              <p className="truncate text-[12px] text-[#464554] sm:text-[13px]">{kpi.label}</p>
              <p className="mt-1 whitespace-nowrap font-display text-[17px] font-bold tabular-nums text-[#171B26] sm:text-[22px] md:text-[24px]">
                $ {formatARS(kpi.amount)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 text-[18px] font-semibold text-[#171B26]">Evolución Mensual</h2>
            <MonthlyEvolutionChart series={landingEvolution()} />
          </div>
          <div>
            <h2 className="mb-4 text-[18px] font-semibold text-[#171B26]">Gastos por Categoría</h2>
            <CategoryDonutChart items={[...LANDING_DONUT_ITEMS]} total={LANDING_DONUT_TOTAL} />
          </div>
        </div>
      </div>

      <div
        style={{ animationDelay: '420ms' }}
        className="sw-fade-up mt-6 rounded-xl border border-[#FDE68A] bg-white px-4 py-3 shadow-lg md:absolute md:-bottom-5 md:right-8 md:mt-0"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEF3C7] text-[#D97706]">
            <AlertTriangle size={18} aria-hidden="true" />
          </span>
          <p className="text-[14px] font-medium text-[#171B26]">{ALERT_COPY}</p>
        </div>
      </div>
    </div>
  )
}
