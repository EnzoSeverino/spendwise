import { EntityLogo } from '../atoms/EntityLogo'

/** Soft tint per account family (DESIGN.md §5.3). */
const FAMILY_STYLES: Record<string, string> = {
  // Billeteras celeste/índigo: Mercado Pago, BBVA, Banco Nación, MODO.
  mercado_pago: 'bg-[#E1E0FF]/50 text-[#2F2EBE]',
  bbva: 'bg-[#E1E0FF]/50 text-[#2F2EBE]',
  banco_nacion: 'bg-[#E1E0FF]/50 text-[#2F2EBE]',
  modo: 'bg-[#E1E0FF]/50 text-[#2F2EBE]',
  // Billeteras violeta/fintech: Ualá, Brubank, Naranja X.
  uala: 'bg-[#E9DDFF]/70 text-[#5516BE]',
  brubank: 'bg-[#E9DDFF]/70 text-[#5516BE]',
  naranja_x: 'bg-[#E9DDFF]/70 text-[#5516BE]',
  // Bancos rojo/naranja: Galicia, Santander, ICBC, Supervielle.
  galicia: 'bg-[#FFDAD6]/50 text-[#93000A]',
  santander: 'bg-[#FFDAD6]/50 text-[#93000A]',
  icbc: 'bg-[#FFDAD6]/50 text-[#93000A]',
  supervielle: 'bg-[#FFDAD6]/50 text-[#93000A]',
  // Efectivo / Lemon / cuentas verdes.
  cash: 'bg-[#6FFBBE]/40 text-[#005236]',
  lemon: 'bg-[#6FFBBE]/40 text-[#005236]',
  // Genérico / Macro / personalizadas.
  macro: 'bg-[#EBEDFC] text-[#464554]',
  generic_bank: 'bg-[#EBEDFC] text-[#464554]',
  generic_wallet: 'bg-[#EBEDFC] text-[#464554]',
  generic_card: 'bg-[#EBEDFC] text-[#464554]',
}

const DEFAULT_STYLE = 'bg-[#EBEDFC] text-[#464554]'

interface AccountBadgeProps {
  name: string
  iconKey: string
}

export function AccountBadge({ name, iconKey }: AccountBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${
        FAMILY_STYLES[iconKey] ?? DEFAULT_STYLE
      }`}
    >
      <EntityLogo iconKey={iconKey} size={14} />
      {name}
    </span>
  )
}
