import { PlayCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ScrollReveal } from './ScrollReveal'

interface LandingCtaBannerProps {
  onDemo: () => void
  isPending: boolean
  isSlow: boolean
  error: string | null
}

/** §6.1.7: contained dark CTA banner with the two entry points. */
export function LandingCtaBanner({ onDemo, isPending, isSlow, error }: LandingCtaBannerProps) {
  return (
    <section className="bg-white py-24">
      <ScrollReveal className="px-4 md:px-8">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-[#0B0F19] px-8 py-16 md:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[#6063EE]/25 blur-3xl"
          />

          <div className="relative text-center">
            <h2 className="text-balance font-display text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-[#EEF0FF] md:text-[36px] md:leading-[44px] md:tracking-[-0.02em]">
              Empezá a ordenar tus finanzas hoy
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-[18px] leading-[28px] text-[#C7C4D7]">
              Creá tu cuenta gratis o explorá la demo con datos de ejemplo.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#6063EE] px-6 py-2.5 text-[14px] font-semibold text-white shadow-lg shadow-[#6063EE]/25 transition-all duration-150 hover:bg-[#4648D4] active:scale-[0.98]"
              >
                Crear cuenta gratis
              </Link>
              <button
                type="button"
                onClick={onDemo}
                disabled={isPending}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#767586]/30 bg-[#2C303B]/60 px-6 py-2.5 text-[14px] font-semibold text-[#EEF0FF] transition-all duration-150 hover:bg-[#2C303B] active:scale-[0.98] disabled:opacity-60"
              >
                <PlayCircle size={20} aria-hidden="true" />
                {isPending ? 'Entrando…' : 'Probar Demo'}
              </button>
            </div>

            {isSlow && (
              <p
                role="status"
                className="mx-auto mt-4 max-w-xl rounded-lg border border-[#767586]/40 bg-[#2C303B]/70 px-4 py-2.5 text-center text-[13px] text-[#C7C4D7]"
              >
                Iniciando el servidor, esto puede demorar unos segundos la primera vez…
              </p>
            )}

            {error !== null && (
              <p
                role="alert"
                className="mx-auto mt-6 max-w-2xl rounded-lg border border-[#BA1A1A]/60 bg-[#BA1A1A]/25 px-4 py-3 text-[15px] leading-[24px] text-[#FFDAD6]"
              >
                {error}
              </p>
            )}
          </div>
        </div>
      </ScrollReveal>
    </section>
  )
}
