export type CategoryType = 'expense' | 'income'

/** JSON shape of the API. */
export interface CategoryPayload {
  id: string
  name: string
  type: CategoryType
  color: string
  icon_key: string
  is_active: boolean
}

export interface Category {
  id: string
  name: string
  type: CategoryType
  color: string
  icon_key: string
  is_active: boolean
}

export interface CategoryInput {
  name: string
  type: CategoryType
  color: string
  icon_key: string
}

export interface CategoryUpdateInput {
  name: string
  color: string
  icon_key: string
}

export const CATEGORY_GROUPS: Array<{ type: CategoryType; title: string }> = [
  { type: 'expense', title: 'Gastos' },
  { type: 'income', title: 'Ingresos' },
]

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
}

/** Swatch palette for the color picker (DESIGN.md category tones). */
export const CATEGORY_COLOR_SWATCHES = [
  '#4648D4',
  '#6B38D4',
  '#2F2EBE',
  '#5516BE',
  '#D97706',
  '#464554',
  '#BA1A1A',
  '#006C49',
  '#00885D',
  '#005236',
]
