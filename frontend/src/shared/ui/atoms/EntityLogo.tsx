import { ENTITY_LOGOS, GENERIC_ICONS } from './EntityLogo.constants'

interface EntityLogoProps {
  iconKey: string
  size?: number
  className?: string
}

export function EntityLogo({ iconKey, size = 24, className = '' }: EntityLogoProps) {
  const logo = ENTITY_LOGOS[iconKey]
  if (logo !== undefined) {
    return (
      <img
        src={logo}
        alt=""
        width={size}
        height={size}
        className={`shrink-0 rounded-md object-contain ${className}`}
      />
    )
  }

  const Icon = GENERIC_ICONS[iconKey] ?? GENERIC_ICONS.generic_wallet
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" className={`shrink-0 ${className}`} />
}
