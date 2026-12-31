import { Link } from 'react-router-dom'
import { BrandLogo } from '@/shared/ui/atoms/BrandLogo'
import { LANDING_ANCHORS } from '../data/landing-data'

/** §6.1.1: sticky dark navbar with anchors and the two session actions. */
export function LandingNavbar() {
  return (
    <header className="sticky top-0 z-50 h-16 border-b border-white/10 bg-[#2C303B]/95 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 md:px-8">
        <Link to="/" aria-label="SpendWise — Inicio" className="group flex items-center">
          <BrandLogo theme="dark" hideWordmarkOnMobile />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {LANDING_ANCHORS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="text-[14px] font-medium text-[#C7C4D7] transition-colors hover:text-[#EEF0FF]"
            >
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/login"
            className="whitespace-nowrap rounded-lg px-2 py-3 text-[14px] font-medium text-[#C7C4D7] transition-colors hover:text-[#EEF0FF] sm:px-3 md:py-2"
          >
            Iniciar sesión
          </Link>
          <Link
            to="/register"
            className="whitespace-nowrap rounded-lg bg-[#6063EE] px-3 py-3 text-[14px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4648D4] sm:px-4 md:py-2.5"
          >
            Empezar gratis
          </Link>
        </div>
      </div>
    </header>
  )
}
