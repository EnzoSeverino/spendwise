import { Banknote, CreditCard, Landmark, Wallet, type LucideIcon } from 'lucide-react'
import bancoNacionLogo from '@/assets/logos/banco_nacion.svg'
import bbvaLogo from '@/assets/logos/bbva.svg'
import brubankLogo from '@/assets/logos/brubank.svg'
import galiciaLogo from '@/assets/logos/galicia.svg'
import icbcLogo from '@/assets/logos/icbc.svg'
import lemonLogo from '@/assets/logos/lemon.svg'
import macroLogo from '@/assets/logos/macro.svg'
import mercadoPagoLogo from '@/assets/logos/mercado_pago.svg'
import modoLogo from '@/assets/logos/modo.svg'
import naranjaXLogo from '@/assets/logos/naranja_x.svg'
import santanderLogo from '@/assets/logos/santander.svg'
import supervielleLogo from '@/assets/logos/supervielle.svg'
import ualaLogo from '@/assets/logos/uala.svg'

/**
 * icon_key → visual map for the 17 account keys (4 generic Lucide icons +
 * 13 simplified brand marks). The backend's `ACCOUNT_ICON_KEYS` catalog stays
 * the single validation authority; this map only knows how to render keys.
 */
export const ENTITY_LOGOS: Record<string, string> = {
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

export const GENERIC_ICONS: Record<string, LucideIcon> = {
  cash: Banknote,
  generic_bank: Landmark,
  generic_wallet: Wallet,
  generic_card: CreditCard,
}

export const ACCOUNT_ICON_KEYS: string[] = [
  ...Object.keys(GENERIC_ICONS),
  ...Object.keys(ENTITY_LOGOS),
]
