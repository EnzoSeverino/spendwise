import { MoreHorizontal } from 'lucide-react'
import type { CSSProperties } from 'react'
import { CATEGORY_ICONS } from './CategoryIcon.constants'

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
