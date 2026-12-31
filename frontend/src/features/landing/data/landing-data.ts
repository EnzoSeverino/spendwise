import {
  BellRing,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Budget, BudgetStatus } from '@/features/budgets/domain/budget.types'
import type {
  CategoryDistributionItem,
  EvolutionPoint,
} from '@/features/dashboard/domain/dashboard.types'

/**
 * Honest mock figures for the public landing (change 07, D3).
 */

export interface LandingKpi {
  label: string
  amount: number
}

export interface LandingCategory {
  name: string
  icon_key: string
  color: string
}

export interface LandingPillar {
  icon: LucideIcon
  title: string
  description: string
}

function trailingMonths(count: number): string[] {
  const now = new Date()
  const months: string[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
  }
  return months
}

const DONUT_SPENDS: ReadonlyArray<Omit<CategoryDistributionItem, 'percentage'>> = [
  {
    category_id: 'vivienda-servicios',
    name: 'Vivienda y Servicios',
    color: '#2F2EBE',
    icon_key: 'home',
    amount: 220_000,
  },
  {
    category_id: 'alimentacion',
    name: 'Alimentación',
    color: '#4648D4',
    icon_key: 'utensils',
    amount: 210_000,
  },
  {
    category_id: 'compras',
    name: 'Compras',
    color: '#5516BE',
    icon_key: 'shopping_bag',
    amount: 128_400,
  },
  {
    category_id: 'transporte',
    name: 'Transporte',
    color: '#6B38D4',
    icon_key: 'car',
    amount: 96_300,
  },
  {
    category_id: 'ocio-entretenimiento',
    name: 'Ocio y Entretenimiento',
    color: '#D97706',
    icon_key: 'ticket',
    amount: 85_000,
  },
  {
    category_id: 'suscripciones',
    name: 'Suscripciones',
    color: '#464554',
    icon_key: 'refresh_cw',
    amount: 48_300,
  },
]

const PREVIEW_EXPENSE = DONUT_SPENDS.reduce((sum, item) => sum + item.amount, 0)
const PREVIEW_INCOME = 1_395_000

export { PREVIEW_EXPENSE, PREVIEW_INCOME }

export const LANDING_ANCHORS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '#funcionalidades', label: 'Funcionalidades' },
  { href: '#categorias', label: 'Categorías' },
  { href: '#estadisticas', label: 'Estadísticas' },
]

const EVOLUTION_INCOME = [1_150_000, 1_348_000, 1_262_000, 1_425_000, 1_187_000, PREVIEW_INCOME]
const EVOLUTION_EXPENSE = [684_200, 731_500, 704_800, 769_300, 742_800, PREVIEW_EXPENSE]

export const LANDING_KPIS: readonly LandingKpi[] = [
  { label: 'Balance Total', amount: 1_572_800 },
  { label: 'Ingresos del mes', amount: PREVIEW_INCOME },
  { label: 'Gastos del mes', amount: PREVIEW_EXPENSE },
  { label: 'Ahorro del mes', amount: PREVIEW_INCOME - PREVIEW_EXPENSE },
]

export const LANDING_DONUT_TOTAL = PREVIEW_EXPENSE

export const LANDING_DONUT_ITEMS: readonly CategoryDistributionItem[] = DONUT_SPENDS.map(
  (item) => ({
    ...item,
    percentage: Math.round((item.amount / PREVIEW_EXPENSE) * 1000) / 10,
  }),
)

export function landingEvolution(): EvolutionPoint[] {
  const months = trailingMonths(EVOLUTION_INCOME.length)
  return months.map((month, index) => ({
    month,
    income: EVOLUTION_INCOME[index],
    expense: EVOLUTION_EXPENSE[index],
  }))
}

function budgetStatus(percentage: number): BudgetStatus {
  if (percentage >= 100) return 'exceeded'
  if (percentage >= 80) return 'warning'
  return 'ok'
}

interface BudgetSeedLiteral {
  category: { id: string; name: string; color: string; icon_key: string; is_active: boolean }
  limit_amount: number
  spent_amount: number
}

const BUDGET_LITERALS: readonly BudgetSeedLiteral[] = [
  {
    category: {
      id: 'alimentacion',
      name: 'Alimentación',
      color: '#4648D4',
      icon_key: 'utensils',
      is_active: true,
    },
    limit_amount: 280_000,
    spent_amount: 210_000,
  },
  {
    category: {
      id: 'ocio-entretenimiento',
      name: 'Ocio y Entretenimiento',
      color: '#D97706',
      icon_key: 'ticket',
      is_active: true,
    },
    limit_amount: 100_000,
    spent_amount: 85_000,
  },
  {
    category: {
      id: 'vivienda-servicios',
      name: 'Vivienda y Servicios',
      color: '#2F2EBE',
      icon_key: 'home',
      is_active: true,
    },
    limit_amount: 200_000,
    spent_amount: 220_000,
  },
]

export function landingBudgets(): Budget[] {
  const month = trailingMonths(EVOLUTION_INCOME.length).at(-1) ?? ''
  return BUDGET_LITERALS.map((literal, index) => {
    const percentage = Math.round((literal.spent_amount / literal.limit_amount) * 1000) / 10
    return {
      id: `landing-budget-${index + 1}`,
      month,
      ...literal,
      percentage,
      status: budgetStatus(percentage),
      currency: 'ARS',
    }
  })
}

export const LANDING_CATEGORIES: readonly LandingCategory[] = [
  { name: 'Alimentación', icon_key: 'utensils', color: '#4648D4' },
  { name: 'Transporte', icon_key: 'car', color: '#6B38D4' },
  { name: 'Vivienda y Servicios', icon_key: 'home', color: '#2F2EBE' },
  { name: 'Compras', icon_key: 'shopping_bag', color: '#5516BE' },
  { name: 'Ocio y Entretenimiento', icon_key: 'ticket', color: '#D97706' },
  { name: 'Suscripciones', icon_key: 'refresh_cw', color: '#464554' },
  { name: 'Salud', icon_key: 'heart_pulse', color: '#BA1A1A' },
  { name: 'Otros gastos', icon_key: 'more_horizontal', color: '#464554' },
  { name: 'Sueldo', icon_key: 'banknote', color: '#006C49' },
  { name: 'Freelance / Extras', icon_key: 'briefcase', color: '#00885D' },
  { name: 'Otros ingresos', icon_key: 'plus_circle', color: '#005236' },
]

export const LANDING_PILLARS: readonly LandingPillar[] = [
  {
    icon: Wallet,
    title: 'Cuentas en ARS y USD',
    description:
      'Efectivo, billeteras y bancos argentinos con sus logos, transferencias internas y patrimonio consolidado con dólar Oficial, MEP y Blue en vivo.',
  },
  {
    icon: Repeat,
    title: 'Cuotas y recurrentes',
    description:
      'Cargá compras en cuotas mensuales en un paso y administrá suscripciones, alquileres o ingresos fijos con carga rápida.',
  },
  {
    icon: Target,
    title: 'Metas de ahorro',
    description:
      'Definí objetivos con fecha límite, registrá aportes o retiros y mirá cuánto te conviene separar por mes.',
  },
  {
    icon: BellRing,
    title: 'Presupuestos con alertas',
    description:
      'Poné límites mensuales por categoría en ARS o USD y recibí avisos visuales claros al alcanzar el 80% y el 100%.',
  },
  {
    icon: Sparkles,
    title: 'Insights automáticos',
    description:
      'Detectá subas y bajas frente a tu promedio reciente, proyecciones de gasto mensual y evolución de ingresos vs. egresos.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacidad y exportación',
    description:
      'Ocultá todos los montos con un clic, exportá tus movimientos filtrados a CSV e iniciá sesión con email o Google.',
  },
]
