import {
  Car,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  PiggyBank,
  Plane,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

const GOAL_ICONS: Record<string, LucideIcon> = {
  'piggy-bank': PiggyBank,
  plane: Plane,
  home: Home,
  car: Car,
  laptop: Laptop,
  'graduation-cap': GraduationCap,
  'heart-pulse': HeartPulse,
  'shield-check': ShieldCheck,
  gift: Gift,
  sparkles: Sparkles,
}

interface GoalIconProps {
  iconKey: string
  size?: number
  className?: string
}

export function GoalIcon({ iconKey, size = 20, className = '' }: GoalIconProps) {
  const Icon = GOAL_ICONS[iconKey] ?? PiggyBank
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" className={className} />
}
