import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/features/auth/application/AuthContext'
import { UsdRateBar } from '@/features/rates/components/UsdRateBar'
import { errorMessage } from '@/shared/lib/errors'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import {
  useAccounts,
  useCreateAccount,
  useDeleteAccount,
  useUpdateAccount,
} from '../application/useAccounts'
import { AccountFormModal } from '../components/AccountFormModal'
import { AccountSummaryCard } from '../components/AccountSummaryCard'
import type { Account, AccountInput } from '../domain/account.types'

export default function AccountsPage() {
  const { user } = useAuth()
  const isDemo = user?.is_demo === true
  const { data: accounts, isLoading, isError, error, refetch } = useAccounts()
  const createAccount = useCreateAccount()
  const updateAccount = useUpdateAccount()
  const deleteAccount = useDeleteAccount()

  const [editing, setEditing] = useState<Account | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Account | null>(null)
  const [archiveNotice, setArchiveNotice] = useState<string | null>(null)

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    createAccount.reset()
    updateAccount.reset()
  }

  const handleCreate = (input: AccountInput) => {
    createAccount.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: AccountInput) => {
    if (editing === null) return
    updateAccount.mutate({ id: editing.id, input }, { onSuccess: closeForm })
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteAccount.reset()
  }

  const handleDelete = () => {
    if (deleting === null) return
    // D11: demo confirmations never fire a mutation.
    if (isDemo) return
    deleteAccount.mutate(deleting.id, {
      onSuccess: (archived) => {
        setDeleting(null)
        deleteAccount.reset()
        // D8/US-05: a 200 means the account was archived, not deleted.
        setArchiveNotice(archived !== null ? archived.name : null)
      },
    })
  }

  return (
    <section>
      <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
        Cuentas
      </h1>
      <p className="mt-1 text-[15px] text-[#464554]">
        Dónde vive tu dinero: cada movimiento se origina o termina en una cuenta.
      </p>

      {archiveNotice !== null && (
        <div
          role="status"
          className="mt-4 flex items-start justify-between gap-3 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
        >
          <p>
            La cuenta <strong>{archiveNotice}</strong> se archivó porque tiene movimientos: el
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
        <div
          className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-pulse"
          aria-busy="true"
          aria-label="Cargando cuentas"
        >
          {[0, 1, 2].map((card) => (
            <div key={card} className="h-[136px] rounded-xl border border-[#C7C4D7]/40 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-[#EBEDFC]" />
                <div className="space-y-1.5">
                  <div className="h-4 w-24 rounded bg-[#EBEDFC]" />
                  <div className="h-3 w-16 rounded bg-[#EBEDFC]" />
                </div>
              </div>
              <div className="mt-5 h-6 w-28 rounded bg-[#EBEDFC]" />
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

      {accounts !== undefined && (
        <div className="mt-6 space-y-5">
          <UsdRateBar />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {accounts.map((account) => (
              <AccountSummaryCard key={account.id} account={account}>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      createAccount.reset()
                      updateAccount.reset()
                      setEditing(account)
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#F2F3FF]"
                    title="Editar cuenta"
                    aria-label={`Editar ${account.name}`}
                  >
                    <Pencil size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteAccount.reset()
                      setDeleting(account)
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-lg p-1.5 md:h-auto md:w-auto text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                    title="Eliminar cuenta"
                    aria-label={`Eliminar ${account.name}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </AccountSummaryCard>
            ))}

            <button
              type="button"
              onClick={() => {
                createAccount.reset()
                updateAccount.reset()
                setCreating(true)
              }}
              className="flex min-h-[136px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#C7C4D7]/70 bg-white/60 p-4 text-sm font-semibold text-[#464554] hover:border-[#4648D4] hover:bg-[#E1E0FF]/20 hover:text-[#4648D4]"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EBEDFC]">
                <Plus size={20} />
              </span>
              Agregar cuenta
            </button>
          </div>
        </div>
      )}

      {(creating || editing !== null) && (
        <AccountFormModal
          title={editing !== null ? 'Editar cuenta' : 'Agregar cuenta'}
          submitLabel={editing !== null ? 'Guardar cambios' : 'Crear cuenta'}
          isPending={createAccount.isPending || updateAccount.isPending}
          isDemo={isDemo}
          error={
            editing !== null
              ? updateAccount.error !== null
                ? errorMessage(updateAccount.error)
                : null
              : createAccount.error !== null
                ? errorMessage(createAccount.error)
                : null
          }
          initial={
            editing !== null
              ? {
                  name: editing.name,
                  type: editing.type,
                  icon_key: editing.icon_key,
                  initial_balance: editing.initial_balance.toFixed(2),
                  currency: editing.currency,
                }
              : {
                  name: '',
                  type: 'cash',
                  icon_key: 'cash',
                  initial_balance: '0.00',
                  currency: 'ARS',
                }
          }
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar cuenta" onClose={closeDelete}>
          <p className="text-sm text-[#464554]">
            ¿Eliminar la cuenta <strong>{deleting.name}</strong>? Solo es posible si todavía no
            tiene movimientos.
          </p>
          <div className="mt-3">
            <DemoNotice isDemo={isDemo} />
          </div>
          {deleteAccount.error !== null && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {errorMessage(deleteAccount.error)}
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
              disabled={deleteAccount.isPending || isDemo}
              className="rounded-lg bg-[#BA1A1A] px-4 py-3 md:py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
            >
              {deleteAccount.isPending ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
