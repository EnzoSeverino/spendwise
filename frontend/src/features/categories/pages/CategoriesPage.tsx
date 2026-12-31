import { X } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/features/auth/application/AuthContext'
import { errorMessage } from '@/shared/lib/errors'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import {
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '../application/useCategories'
import { CategoryFormModal } from '../components/CategoryFormModal'
import { CategoryGroupSection } from '../components/CategoryGroupSection'
import { CATEGORY_GROUPS, type Category, type CategoryType } from '../domain/category.types'

export default function CategoriesPage() {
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
          {CATEGORY_GROUPS.map(({ type, title }) => (
            <CategoryGroupSection
              key={type}
              title={title}
              categories={categories.filter((category) => category.type === type)}
              onAdd={() => {
                createCategory.reset()
                updateCategory.reset()
                setCreatingIn(type)
              }}
              onEdit={(category) => {
                createCategory.reset()
                updateCategory.reset()
                setEditing(category)
              }}
              onDelete={(category) => {
                deleteCategory.reset()
                setDeleting(category)
              }}
            />
          ))}
        </div>
      )}

      {(creatingIn !== null || editing !== null) && (
        <CategoryFormModal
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
            <DemoNotice isDemo={isDemo} />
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
