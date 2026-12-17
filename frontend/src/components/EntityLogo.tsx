import { Banknote, CreditCard, Landmark, Wallet, type LucideIcon } from 'lucide-react'
import bancoNacionLogo from '../assets/logos/banco_nacion.svg'
import bbvaLogo from '../assets/logos/bbva.svg'
import brubankLogo from '../assets/logos/brubank.svg'
import galiciaLogo from '../assets/logos/galicia.svg'
import icbcLogo from '../assets/logos/icbc.svg'
import lemonLogo from '../assets/logos/lemon.svg'
import macroLogo from '../assets/logos/macro.svg'
import mercadoPagoLogo from '../assets/logos/mercado_pago.svg'
import modoLogo from '../assets/logos/modo.svg'
import naranjaXLogo from '../assets/logos/naranja_x.svg'
import santanderLogo from '../assets/logos/santander.svg'
import supervielleLogo from '../assets/logos/supervielle.svg'
import ualaLogo from '../assets/logos/uala.svg'

/**
 * icon_key → visual map for the 17 account keys (4 generic Lucide icons +
 * 13 simplified brand marks). The backend's `ACCOUNT_ICON_KEYS` catalog stays
 * the single validation authority; this map only knows how to render keys.
 */
const ENTITY_LOGOS: Record<string, string> = {
  mercado_pago: mercadoPagoLogo,
  uala: ualaLogo,
  brubank: brubankLogo,
  modo: modoLogo,
  lemon: lemonLogo,
  naranja_x: naranjaXLogo,
  banco_nacion: bancoNacionLogo,
  galicia: galiciaLogo,
  santander: santanderLogo,
  bbva: bbvaLogo,
  macro: macroLogo,
  icbc: icbcLogo,
  supervielle: supervielleLogo,
}

const GENERIC_ICONS: Record<string, LucideIcon> = {
  cash: Banknote,
  generic_bank: Landmark,
  generic_wallet: Wallet,
  generic_card: CreditCard,
}

export const ACCOUNT_ICON_KEYS: string[] = [
  ...Object.keys(GENERIC_ICONS),
  ...Object.keys(ENTITY_LOGOS),
]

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
