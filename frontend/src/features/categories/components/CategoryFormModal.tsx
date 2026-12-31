import { useState, type FormEvent } from 'react'
import { CategoryIcon } from '@/shared/ui/atoms/CategoryIcon'
import { CATEGORY_ICON_KEYS } from '@/shared/ui/atoms/CategoryIcon.constants'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import {
  CATEGORY_COLOR_SWATCHES,
  CATEGORY_TYPE_LABELS,
  type CategoryType,
} from '../domain/category.types'

interface CategoryFormModalProps {
  title: string
  initial: { name: string; type: CategoryType; color: string; icon_key: string }
  typeFixed: boolean
  submitLabel: string
  isPending: boolean
  /** D11: demo sessions explore the form but never submit. */
  isDemo: boolean
  error: string | null
  onSubmit: (input: {
    name: string
    type: CategoryType
    color: string
    icon_key: string
  }) => void
  onClose: () => void
}

export function CategoryFormModal({
  title,
  initial,
  typeFixed,
  submitLabel,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: CategoryFormModalProps) {
  const [name, setName] = useState(initial.name)
  const [type, setType] = useState<CategoryType>(initial.type)
  const [color, setColor] = useState(initial.color)
  const [iconKey, setIconKey] = useState(initial.icon_key)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // D11: the demo submit path is a no-op — not even Enter can fire a request.
    if (isDemo) return
    onSubmit({ name, type, color, icon_key: iconKey })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <DemoNotice isDemo={isDemo} />
        {error !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        <div>
          <label htmlFor="category-name" className="block text-sm font-medium text-[#171B26]">
            Nombre
          </label>
          <input
            id="category-name"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
          />
        </div>

        <div>
          <label htmlFor="category-type" className="block text-sm font-medium text-[#171B26]">
            Tipo
          </label>
          <select
            id="category-type"
            value={type}
            disabled={typeFixed}
            onChange={(event) => setType(event.target.value as CategoryType)}
            className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white py-3 pl-3 pr-9 text-[14px] text-[#171B26] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 disabled:bg-slate-50 disabled:text-slate-500 md:py-2"
          >
            <option value="expense">{CATEGORY_TYPE_LABELS.expense}</option>
            <option value="income">{CATEGORY_TYPE_LABELS.income}</option>
          </select>
          {typeFixed && (
            <p className="mt-1 text-xs text-slate-500">
              El tipo no puede cambiar después de crear la categoría.
            </p>
          )}
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-[#171B26]">Color</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORY_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                onClick={() => setColor(swatch)}
                aria-pressed={swatch === color}
                aria-label={swatch}
                className={`min-h-[44px] min-w-[44px] h-8 w-8 rounded-full border-2 md:min-h-0 md:min-w-0 ${
                  swatch === color ? 'border-[#171B26]' : 'border-transparent'
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="block text-sm font-medium text-[#171B26]">Ícono</legend>
          <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-6">
            {CATEGORY_ICON_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIconKey(key)}
                aria-pressed={key === iconKey}
                aria-label={key}
                className={`flex h-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border md:min-h-0 md:min-w-0 ${
                  key === iconKey
                    ? 'border-[#4648D4] bg-[#E1E0FF]'
                    : 'border-slate-200 bg-white hover:border-[#4648D4]'
                }`}
              >
                <CategoryIcon iconKey={key} color={color} size="sm" />
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending || isDemo}
            className="rounded-lg bg-[#4648D4] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? 'Guardando…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}
