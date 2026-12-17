import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
  type Category,
  type CategoryType,
} from '../api/categories'
import { useAuth } from '../auth/store'
import { CategoryIcon, CATEGORY_ICON_KEYS } from '../components/CategoryIcon'
import { DemoNotice } from '../components/DemoNotice'
import { Modal } from '../components/Modal'
import { errorMessage } from '../lib/errors'

const GROUPS: Array<{ type: CategoryType; title: string }> = [
  { type: 'expense', title: 'Gastos' },
  { type: 'income', title: 'Ingresos' },
]

const TYPE_LABELS: Record<CategoryType, string> = {
  expense: 'Gasto',
  income: 'Ingreso',
}

/** Swatch palette for the color picker (DESIGN.md category tones). */
const COLOR_SWATCHES = [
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

interface CategoryFormProps {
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

function CategoryForm({
  title,
  initial,
  typeFixed,
  submitLabel,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: CategoryFormProps) {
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
        <DemoNotice />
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
            <option value="expense">{TYPE_LABELS.expense}</option>
            <option value="income">{TYPE_LABELS.income}</option>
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
            {COLOR_SWATCHES.map((swatch) => (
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

export default function Categories() {
  const { user } = useAuth()
  const isDemo = user?.is_demo === true
  const { data: categories, isLoading, isError, error, refetch } = useCategories()
  const createCategory = useCreateCategory()
  const updateCategory = useUpdateCategory()
  const deleteCategory = useDeleteCategory()

  const [creatingIn, setCreatingIn] = useState<CategoryType | null>(null)
  const [editing, setEditing] = useState<Category | null>(null)
  const [deleting, setDeleting] = useState<Category | null>(null)
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null)

  const closeForm = () => {
    setCreatingIn(null)
    setEditing(null)
    createCategory.reset()
    updateCategory.reset()
  }

  const handleCreate = (input: {
    name: string
    type: CategoryType
    color: string
    icon_key: string
  }) => {
    createCategory.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: {
    name: string
    type: CategoryType
    color: string
    icon_key: string
  }) => {
    if (editing === null) return
    // The update payload never carries `type`: it is fixed after creation.
    updateCategory.mutate(
      {
        id: editing.id,
        input: { name: input.name, color: input.color, icon_key: input.icon_key },
      },
      { onSuccess: closeForm },
    )
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteCategory.reset()
  }

  const handleDelete = () => {
    if (deleting === null) return
    // D11: demo confirmations never fire a mutation.
    if (isDemo) return
    deleteCategory.mutate(deleting.id, {
      onSuccess: (archived) => {
        setDeleting(null)
        deleteCategory.reset()
        // D8/BR-14: a 200 means the category was archived, not deleted.
        setArchiveNotice(archived !== null ? archived.name : null)
      },
    })
  }

  return (
    <section>
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
        Categorías
      </h1>
      <p className="mt-1 text-[15px] text-[#464554]">
        La forma en que clasificás cada movimiento, agrupada en gastos e ingresos.
      </p>

      {archiveNotice !== null && (
        <div
          role="status"
          className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
        >
          <p>
            La categoría <strong>{archiveNotice}</strong> se archivó porque tiene movimientos: el
            historial se conserva intacto.
          </p>
          <button
            type="button"
            onClick={() => setArchiveNotice(null)}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg p-1 md:h-auto md:w-auto text-[#006C49] hover:bg-[#6FFBBE]/40"
            aria-label="Cerrar aviso"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {isLoading && (
        <div className="mt-6 space-y-4 animate-pulse" aria-busy="true" aria-label="Cargando categorías">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-3 rounded-xl border border-[#C7C4D7]/40 bg-white px-4 py-3 shadow-sm">
              <div className="h-9 w-9 rounded-full bg-[#EBEDFC]" />
              <div className="space-y-1.5">
                <div className="h-4 w-32 rounded bg-[#EBEDFC]" />
                <div className="h-3 w-16 rounded bg-[#EBEDFC]" />
              </div>
            </div>
          ))}
        </div>
      )}
      {isError && (
        <div
          role="alert"
          className="mt-6 flex items-center justify-between gap-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          <span>{errorMessage(error)}</span>
          <button
            type="button"
            onClick={() => refetch()}
            className="shrink-0 font-semibold underline hover:no-underline"
          >
            Reintentar
          </button>
        </div>
      )}

      {categories !== undefined && (
        <div className="mt-6 space-y-8">
          {GROUPS.map(({ type, title }) => {
            const group = categories.filter((category) => category.type === type)
            return (
              <div key={type}>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-[#171B26]">
                    {title}
                    <span className="ml-2 text-sm font-normal text-[#464554]">
                      {group.length}
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      createCategory.reset()
                      updateCategory.reset()
                      setCreatingIn(type)
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-[#C7C4D7]/70 px-3 py-3 md:py-1.5 text-sm font-semibold text-[#4648D4] hover:bg-[#E1E0FF]/30"
                  >
                    <Plus size={16} />
                    Agregar
                  </button>
                </div>

                <ul className="mt-3 divide-y divide-[#C7C4D7]/30 rounded-xl border border-[#C7C4D7]/40 bg-white shadow-sm">
                  {group.length === 0 ? (
                    <li className="px-4 py-6 text-center text-sm text-[#464554]">
                      No tenés categorías activas en {title.toLowerCase()}.
                    </li>
                  ) : (
                    group.map((category) => (
                      <li key={category.id} className="flex items-center gap-3 px-4 py-3">
                        <CategoryIcon iconKey={category.icon_key} color={category.color} size="md" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#171B26]">
                            {category.name}
                          </p>
                          <p className="text-xs text-[#464554]">
                            {TYPE_LABELS[category.type]}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              createCategory.reset()
                              updateCategory.reset()
                              setEditing(category)
                            }}
                            className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#F2F3FF]"
                            title="Editar categoría"
                            aria-label={`Editar ${category.name}`}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCategory.reset()
                              setDeleting(category)
                            }}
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
          })}
        </div>
      )}

      {(creatingIn !== null || editing !== null) && (
        <CategoryForm
          title={editing !== null ? 'Editar categoría' : 'Agregar categoría'}
          submitLabel={editing !== null ? 'Guardar cambios' : 'Crear categoría'}
          typeFixed={editing !== null}
          isPending={createCategory.isPending || updateCategory.isPending}
          isDemo={isDemo}
          error={
            editing !== null
              ? updateCategory.error !== null
                ? errorMessage(updateCategory.error)
                : null
              : createCategory.error !== null
                ? errorMessage(createCategory.error)
                : null
          }
          initial={
            editing !== null
              ? {
                  name: editing.name,
                  type: editing.type,
                  color: editing.color,
                  icon_key: editing.icon_key,
                }
              : {
                  name: '',
                  type: creatingIn ?? 'expense',
                  color: '#4648D4',
                  icon_key: 'more_horizontal',
                }
          }
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar categoría" onClose={closeDelete}>
          <p className="text-sm text-[#464554]">
            ¿Eliminar la categoría <strong>{deleting.name}</strong>? Solo es posible si todavía no
            tiene transacciones ni presupuestos.
          </p>
          <div className="mt-3">
            <DemoNotice />
          </div>
          {deleteCategory.error !== null && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {errorMessage(deleteCategory.error)}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeDelete}
              className="rounded-lg border border-slate-300 px-4 py-3 md:py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleteCategory.isPending || isDemo}
              className="rounded-lg bg-[#BA1A1A] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
            >
              {deleteCategory.isPending ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
