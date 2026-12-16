import { LANDING_ANCHORS } from '../../lib/landing-data'

const CURRENT_YEAR = new Date().getFullYear()

/** §6.1.8: minimalist footer with logo, anchors and copyright. */
export function LandingFooter() {
  return (
    <footer className="border-t border-[#C7C4D7]/50 bg-[#FAF8FF] py-10">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 md:flex-row md:justify-between md:px-8">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#4648D4] text-sm font-bold text-white shadow-sm">
            SW
          </span>
          <span className="text-lg font-bold tracking-tight text-[#171B26]">SpendWise</span>
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
          {LANDING_ANCHORS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              className="py-3 text-[14px] font-medium text-[#464554] transition-colors hover:text-[#171B26] md:py-0"
            >
              {label}
            </a>
          ))}
        </nav>

        <p className="text-[13px] text-[#464554]">
          © {CURRENT_YEAR} SpendWise. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  )
}
