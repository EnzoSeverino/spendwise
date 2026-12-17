import {
  BellRing,
  Repeat,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import type { Budget, BudgetStatus } from '../api/budgets'
import type { CategoryDistributionItem, EvolutionPoint } from '../api/dashboard'

/**
 * Honest mock figures for the public landing (change 07, D3).
 *
 * One auditable module holds every amount the landing shows. Honesty
 * invariants (DESIGN.md §6.2 — no pricing, no invented metrics):
 * - Savings always equals income minus expense (computed, never literal).
 * - The donut's amounts sum to the preview month's expenses (computed).
 * - The Ocio budget sits at exactly 85% to match the floating alert card's
 *   copy ("Alerta: alcanzaste el 85% de tu presupuesto de Ocio").
 * - The three budget rows cover ok / warning / exceeded (§6.1.6).
 *
 * Month labels are the trailing `YYYY-MM` values computed at call time, so the
 * preview never renders a stale month axis.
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

/** Trailing `count` calendar months as `YYYY-MM`, oldest first. */
function trailingMonths(count: number): string[] {
  const now = new Date()
  const months: string[] = []
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1)
    months.push(`${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`)
  }
  return months
}

/**
 * Preview-month expenses by category (ARS). Their sum IS the preview month's
 * expense total (D3 invariant) and the last evolution point's expense.
 */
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

/** Navbar/footer anchor links (§6.1.1, §6.1.8). */
export const LANDING_ANCHORS: ReadonlyArray<{ href: string; label: string }> = [
  { href: '#funcionalidades', label: 'Funcionalidades' },
  { href: '#categorias', label: 'Categorías' },
  { href: '#estadisticas', label: 'Estadísticas' },
]

/** Six-month fixed amount series (ARS), oldest → newest (D3). */
const EVOLUTION_INCOME = [1_150_000, 1_348_000, 1_262_000, 1_425_000, 1_187_000, PREVIEW_INCOME]
const EVOLUTION_EXPENSE = [684_200, 731_500, 704_800, 769_300, 742_800, PREVIEW_EXPENSE]

/** The four §6.1.3 mini KPIs; savings stays income − expense by construction. */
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

/** Six-month evolution series: trailing months at call time, fixed amounts. */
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

/**
 * The §6.1.6 budget rows (ok / warning at exactly 85% / exceeded at 110%).
 * The spent amounts match the donut's category amounts, and the Ocio row must
 * stay at exactly 85% so the floating alert card's copy remains true.
 */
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

/** The three mock budgets stamped with the preview month (D3). */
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

/** The eleven seeded defaults (backend seed catalog + DESIGN.md §5.4). */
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

/** The §6.1.4 value pillars: honest copy about real product features only. */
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
