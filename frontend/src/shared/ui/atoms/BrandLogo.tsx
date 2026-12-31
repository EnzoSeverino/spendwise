interface BrandLogoProps {
  /** 'md' matches Stitch's navbar (32×32 box, 20×20 mark); 'sm' matches Stitch's footer (28×28 box, 16×16 mark). */
  size?: 'sm' | 'md'
  /** Wordmark ink color for dark vs light surfaces. */
  theme?: 'dark' | 'light'
  /** Hide the wordmark below `sm` where horizontal space is tight (e.g. landing navbar). */
  hideWordmarkOnMobile?: boolean
}

/** Exact SpendWise brand mark from the Stitch Landing Page screen. */
export function BrandLogo({
  size = 'md',
  theme = 'light',
  hideWordmarkOnMobile = false,
}: BrandLogoProps) {
  const boxSize = size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'
  const wordmarkColor = theme === 'dark' ? 'text-[#EEF0FF]' : 'text-[#171B26]'

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`flex ${boxSize} shrink-0 items-center justify-center rounded-lg bg-[#6063EE] shadow-sm`}
      >
        <svg
          className={`${iconSize} text-white`}
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.2}
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      </span>
      <span
        className={`font-display text-[18px] leading-[26px] font-bold tracking-[-0.01em] ${wordmarkColor} ${
          hideWordmarkOnMobile ? 'hidden sm:block' : ''
        }`}
      >
        SpendWise
      </span>
    </span>
  )
}
