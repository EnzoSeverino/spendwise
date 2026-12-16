import {
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Coffee,
  Dumbbell,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  MoreHorizontal,
  Music,
  PawPrint,
  PiggyBank,
  Plane,
  PlusCircle,
  RefreshCw,
  Shirt,
  ShoppingBag,
  Ticket,
  Train,
  Utensils,
  Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { CSSProperties } from 'react'

/**
 * icon_key → Lucide component for the category catalog. The backend's
 * `CATEGORY_ICON_KEYS` stays the single validation authority; this map only
 * knows how to render keys.
 */
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  car: Car,
  home: Home,
  shopping_bag: ShoppingBag,
  ticket: Ticket,
  refresh_cw: RefreshCw,
  heart_pulse: HeartPulse,
  more_horizontal: MoreHorizontal,
  banknote: Banknote,
  briefcase: Briefcase,
  plus_circle: PlusCircle,
  coffee: Coffee,
  plane: Plane,
  graduation_cap: GraduationCap,
  dumbbell: Dumbbell,
  gift: Gift,
  piggy_bank: PiggyBank,
  wrench: Wrench,
  bus: Bus,
  train: Train,
  paw_print: PawPrint,
  baby: Baby,
  shirt: Shirt,
  fuel: Fuel,
  gamepad_2: Gamepad2,
  music: Music,
  book_open: BookOpen,
}

export const CATEGORY_ICON_KEYS: string[] = Object.keys(CATEGORY_ICONS)

const SIZE_MAP = {
  sm: { box: 32, icon: 17 },
  md: { box: 40, icon: 20 },
  lg: { box: 48, icon: 22 },
} as const

interface CategoryIconProps {
  iconKey: string
  color: string
  size?: keyof typeof SIZE_MAP
  className?: string
  /** Overrides merged last, e.g. the §5.5 state tints and square shape. */
  style?: CSSProperties
}

export function CategoryIcon({
  iconKey,
  color,
  size = 'md',
  className = '',
  style,
}: CategoryIconProps) {
  const Icon = CATEGORY_ICONS[iconKey] ?? MoreHorizontal
  const { box, icon } = SIZE_MAP[size]

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${className}`}
      style={{
        width: box,
        height: box,
        backgroundColor: `${color}2E`, // 18% tint of the category color (§5.4)
        color,
        ...style,
      }}
    >
      <Icon size={icon} strokeWidth={1.75} aria-hidden="true" />
    </span>
  )
}
