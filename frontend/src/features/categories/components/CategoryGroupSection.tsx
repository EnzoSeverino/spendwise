import { Pencil, Plus, Trash2 } from 'lucide-react'
import { CategoryIcon } from '@/shared/ui/atoms/CategoryIcon'
import { CATEGORY_TYPE_LABELS, type Category } from '../domain/category.types'

interface CategoryGroupSectionProps {
  title: string
  categories: Category[]
  onAdd: () => void
  onEdit: (category: Category) => void
  onDelete: (category: Category) => void
}

export function CategoryGroupSection({
  title,
  categories,
  onAdd,
  onEdit,
  onDelete,
}: CategoryGroupSectionProps) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-[#171B26]">
          {title}
          <span className="ml-2 text-sm font-normal text-[#464554]">{categories.length}</span>
        </h2>
        <button
          type="button"
          onClick={onAdd}
          className="flex items-center gap-1.5 rounded-lg border border-[#C7C4D7]/70 px-3 py-3 md:py-1.5 text-sm font-semibold text-[#4648D4] hover:bg-[#E1E0FF]/30"
        >
          <Plus size={16} />
          Agregar
        </button>
      </div>

      <ul className="mt-3 divide-y divide-[#C7C4D7]/30 rounded-xl border border-[#C7C4D7]/40 bg-white shadow-sm">
        {categories.length === 0 ? (
          <li className="px-4 py-6 text-center text-sm text-[#464554]">
            No tenés categorías activas en {title.toLowerCase()}.
          </li>
        ) : (
          categories.map((category) => (
            <li key={category.id} className="flex items-center gap-3 px-4 py-3">
              <CategoryIcon iconKey={category.icon_key} color={category.color} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#171B26]">{category.name}</p>
                <p className="text-xs text-[#464554]">{CATEGORY_TYPE_LABELS[category.type]}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(category)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#F2F3FF]"
                  title="Editar categoría"
                  aria-label={`Editar ${category.name}`}
                >
                  <Pencil size={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(category)}
                  className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                  title="Eliminar categoría"
                  aria-label={`Eliminar ${category.name}`}
                >
                  <Trash2 size={16} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
