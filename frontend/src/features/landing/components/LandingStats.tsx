import { BudgetProgressBar } from '@/features/budgets/components/BudgetProgressBar'
import { formatARS } from '@/shared/lib/format'
import { AccountBadge } from '@/shared/ui/molecules/AccountBadge'
import { PREVIEW_EXPENSE, PREVIEW_INCOME, landingBudgets } from '../data/landing-data'
import { ScrollReveal } from './ScrollReveal'

/** §6.1.6: asymmetric copy + budget/account preview with real row components. */
export function LandingStats() {
  const budgets = landingBudgets()

  return (
    <section id="estadisticas" className="scroll-mt-20 bg-white py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <ScrollReveal className="lg:col-span-5">
            <h2 className="text-balance font-display text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:leading-[44px] md:tracking-[-0.02em]">
              Ingresos y gastos, en contexto
            </h2>
            <p className="mt-4 text-[18px] leading-[28px] text-[#464554]">
              Compará tu evolución mes a mes en pesos o dólares, revisá cómo se reparte cada gasto y
              anticipá los límites de tus presupuestos.
            </p>
            <dl className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#C7C4D7]/40 bg-[#FAF8FF] px-4 py-3">
                <dt className="text-[14px] font-medium text-[#464554]">Ingresos del mes</dt>
                <dd className="whitespace-nowrap text-[18px] font-semibold tabular-nums text-[#006C49]">
                  $ {formatARS(PREVIEW_INCOME)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#C7C4D7]/40 bg-[#FAF8FF] px-4 py-3">
                <dt className="text-[14px] font-medium text-[#464554]">Gastos del mes</dt>
                <dd className="whitespace-nowrap text-[18px] font-semibold tabular-nums text-[#171B26]">
                  $ {formatARS(PREVIEW_EXPENSE)}
                </dd>
              </div>
            </dl>
          </ScrollReveal>

          <ScrollReveal delayMs={100} className="lg:col-span-7">
            <div className="rounded-2xl border border-[#C7C4D7]/50 bg-white p-6 shadow-sm md:p-8">
              <h3 className="text-[18px] font-semibold text-[#171B26]">Presupuestos del mes</h3>
              <div className="mt-6 space-y-6">
                {budgets.map((budget) => (
                  <BudgetProgressBar key={budget.id} budget={budget} />
                ))}
              </div>

              <div className="mt-8 border-t border-[#C7C4D7]/30 pt-6">
                <h3 className="text-[18px] font-semibold text-[#171B26]">Tus cuentas</h3>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <AccountBadge name="Mercado Pago" iconKey="mercado_pago" />
                  <AccountBadge name="Banco Galicia" iconKey="galicia" />
                  <AccountBadge name="Ahorro USD" iconKey="brubank" />
                  <AccountBadge name="Efectivo" iconKey="cash" />
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}
