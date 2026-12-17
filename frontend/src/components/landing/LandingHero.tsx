import { CheckCircle2, PlayCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

const MICRO_BADGES = [
  '100% gratuito',
  'Multimoneda ARS y USD',
  'Dólar Oficial, MEP y Blue',
  'Acceso con Google',
]

interface LandingHeroProps {
  onDemo: () => void
  isPending: boolean
  isSlow: boolean
  error: string | null
}

/** §6.1.2: dark hero with glows, gradient headline, CTAs and micro-badges. */
export function LandingHero({ onDemo, isPending, isSlow, error }: LandingHeroProps) {
  return (
    <section className="relative overflow-hidden bg-[#0B0F19] pt-20 pb-28 md:pb-48">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-[#6063EE]/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-32 -left-24 h-96 w-96 rounded-full bg-[#8455EF]/15 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 md:px-8">
        <h1
          className="sw-fade-up mx-auto max-w-3xl text-center font-display text-[36px] leading-[42px] font-bold tracking-[-0.02em] text-[#EEF0FF] md:text-[56px] md:leading-[64px] md:tracking-[-0.025em]"
        >
          Tus gastos, tus cuentas,
          <span className="block bg-gradient-to-r from-[#C0C1FF] via-[#D0BCFF] to-[#E1E0FF] bg-clip-text text-transparent">
            tu mes bajo control.
          </span>
        </h1>

        <p
          style={{ animationDelay: '90ms' }}
          className="sw-fade-up mx-auto mt-6 max-w-2xl text-center text-[18px] leading-[28px] text-[#C7C4D7]"
        >
          Controlá ingresos, gastos y compras en cuotas en pesos y dólares, automatizá suscripciones,
          seguí tus metas de ahorro y anticipá tus presupuestos con alertas e insights automáticos.
        </p>

        <div
          style={{ animationDelay: '180ms' }}
          className="sw-fade-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Link
            to="/register"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#6063EE] px-6 py-2.5 text-[14px] font-semibold text-white shadow-lg shadow-[#6063EE]/25 transition-all duration-150 hover:bg-[#4648D4] active:scale-[0.98]"
          >
            Empezar gratis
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
            className="mx-auto mt-6 max-w-2xl rounded-lg border border-[#BA1A1A]/60 bg-[#BA1A1A]/25 px-4 py-3 text-center text-[15px] leading-[24px] text-[#FFDAD6]"
          >
            {error}
          </p>
        )}

        <ul
          style={{ animationDelay: '260ms' }}
          className="sw-fade-up mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2"
        >
          {MICRO_BADGES.map((badge) => (
            <li key={badge} className="flex items-center gap-1.5 text-[13px] text-[#C7C4D7]">
              <CheckCircle2 size={16} className="shrink-0 text-[#4EDEA3]" aria-hidden="true" />
              {badge}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
