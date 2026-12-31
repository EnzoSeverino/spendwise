import type { Account } from '@/features/accounts/domain/account.types'
import type { Category } from '@/features/categories/domain/category.types'
import type { CurrencyCode } from '@/shared/lib/format'
import type { MonthOption } from '@/shared/lib/months'
import { TYPE_OPTIONS } from '../domain/transaction.helpers'
import type { TransactionFilters } from '../domain/transaction.types'

const FIELD_CLASSES =
  'w-full rounded-lg border border-[#C7C4D7]/50 bg-white text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15'
const SELECT_CLASSES = `${FIELD_CLASSES} py-3 md:py-2 pl-3 pr-9`

interface TransactionFiltersBarProps {
  filters: TransactionFilters
  searchInput: string
  categories: Category[]
  accounts: Account[]
  monthChoices: MonthOption[]
  hasActiveFilters: boolean
  onSearchChange: (value: string) => void
  onFilterChange: (patch: Partial<TransactionFilters>) => void
  onReset: () => void
}

export function TransactionFiltersBar({
  filters,
  searchInput,
  categories,
  accounts,
  monthChoices,
  hasActiveFilters,
  onSearchChange,
  onFilterChange,
  onReset,
}: TransactionFiltersBarProps) {
  return (
    <>
      {/* Filter bar (§5.7/§7.2): search full width, selects in a 2-col grid below md. */}
      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-6 md:gap-3">
        <input
          type="search"
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Buscar por descripción…"
          aria-label="Buscar por descripción"
          className={`col-span-2 px-3 py-3 md:py-2 md:col-span-1 ${FIELD_CLASSES}`}
        />
        <select
          aria-label="Tipo"
          value={filters.type}
          onChange={(event) =>
            onFilterChange({ type: event.target.value as TransactionFilters['type'] })
          }
          className={SELECT_CLASSES}
        >
          {TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Categoría"
          value={filters.category_id ?? ''}
          onChange={(event) =>
            onFilterChange({ category_id: event.target.value === '' ? null : event.target.value })
          }
          className={SELECT_CLASSES}
        >
          <option value="">Categoría: Todas</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Cuenta"
          value={filters.account_id ?? ''}
          onChange={(event) =>
            onFilterChange({ account_id: event.target.value === '' ? null : event.target.value })
          }
          className={SELECT_CLASSES}
        >
          <option value="">Cuenta: Todas</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name} ({account.currency})
            </option>
          ))}
        </select>
        <select
          aria-label="Mes"
          value={filters.month ?? ''}
          onChange={(event) =>
            onFilterChange({ month: event.target.value === '' ? null : event.target.value })
          }
          className={SELECT_CLASSES}
        >
          <option value="">Mes: Todos</option>
          {monthChoices.map((month) => (
            <option key={month.value} value={month.value}>
              {month.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Moneda"
          value={filters.currency ?? ''}
          onChange={(event) =>
            onFilterChange({
              currency: event.target.value === '' ? null : (event.target.value as CurrencyCode),
            })
          }
          className={SELECT_CLASSES}
        >
          <option value="">Moneda: Todas</option>
          <option value="ARS">ARS ($)</option>
          <option value="USD">USD (US$)</option>
        </select>
      </div>

      {(hasActiveFilters || searchInput !== '') && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-semibold text-[#4648D4] hover:underline"
          >
            Limpiar filtros
          </button>
        </div>
      )}
    </>
  )
}
