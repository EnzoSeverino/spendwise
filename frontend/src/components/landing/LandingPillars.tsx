import { LANDING_PILLARS } from '../../lib/landing-data'
import { ScrollReveal } from './ScrollReveal'

/** §6.1.4: four value pillars on white. */
export function LandingPillars() {
  return (
    <section id="funcionalidades" className="scroll-mt-20 bg-white py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <ScrollReveal className="mx-auto max-w-2xl text-center">
          <h2 className="text-balance font-display text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:leading-[44px] md:tracking-[-0.02em]">
            Todo lo que necesitás para ordenar tu plata
          </h2>
          <p className="mt-4 text-[18px] leading-[28px] text-[#464554]">
            SpendWise reúne movimientos, cuotas, suscripciones, metas y presupuestos en pesos y
            dólares en una sola vista clara.
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80} className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {LANDING_PILLARS.map(({ icon: Icon, title, description }) => (
            <article
              key={title}
              className="rounded-xl border border-[#C7C4D7]/40 bg-[#FAF8FF] p-6 transition-all duration-200 ease-out hover:-translate-y-1 hover:border-[#C7C4D7] hover:shadow-[0_10px_25px_-4px_rgba(11,15,25,0.08)] motion-reduce:transition-none motion-reduce:hover:translate-y-0"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#E1E0FF] text-[#4648D4]">
                <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[18px] font-semibold text-[#171B26]">{title}</h3>
              <p className="mt-2 text-[15px] leading-[24px] text-[#464554]">{description}</p>
            </article>
          ))}
        </ScrollReveal>
      </div>
    </section>
  )
}
