import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import {
  useAccounts,
  useCreateAccount,
  useDeleteAccount,
  useUpdateAccount,
  type Account,
  type AccountInput,
  type AccountType,
} from '../api/accounts'
import { ApiError } from '../api/client'
import { useAuth } from '../auth/store'
import { EntityLogo, ACCOUNT_ICON_KEYS } from '../components/EntityLogo'
import { Modal } from '../components/Modal'
import { formatARS } from '../lib/format'

const TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Caja física',
  bank: 'Cuenta bancaria',
  wallet: 'Billetera virtual',
  card: 'Tarjeta',
}

const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'wallet', 'card']

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'No se pudo conectar con el servidor'
}

interface AccountFormProps {
  title: string
  initial: AccountInput
  submitLabel: string
  isPending: boolean
  error: string | null
  onSubmit: (input: AccountInput) => void
  onClose: () => void
}

function AccountForm({
  title,
  initial,
  submitLabel,
  isPending,
  error,
  onSubmit,
  onClose,
}: AccountFormProps) {
  const [name, setName] = useState(initial.name)
  const [type, setType] = useState<AccountType>(initial.type)
  const [iconKey, setIconKey] = useState(initial.icon_key)
  const [balance, setBalance] = useState(initial.initial_balance)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit({ name, type, icon_key: iconKey, initial_balance: balance })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {error}
          </p>
        )}

        <div>
          <label htmlFor="account-name" className="block text-sm font-medium text-slate-700">
            Nombre
          </label>
          <input
            id="account-name"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#6063EE] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="account-type" className="block text-sm font-medium text-slate-700">
            Tipo
          </label>
          <select
            id="account-type"
            value={type}
            onChange={(event) => setType(event.target.value as AccountType)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-[#6063EE] focus:outline-none"
          >
            {ACCOUNT_TYPES.map((option) => (
              <option key={option} value={option}>
                {TYPE_LABELS[option]}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Ícono</legend>
          <div className="mt-2 grid grid-cols-6 gap-2">
            {ACCOUNT_ICON_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIconKey(key)}
                aria-pressed={key === iconKey}
                aria-label={key}
                className={`flex h-10 items-center justify-center rounded-lg border ${
                  key === iconKey
                    ? 'border-[#4648D4] bg-[#E1E0FF]'
                    : 'border-slate-200 bg-white hover:border-[#4648D4]'
                }`}
              >
                <EntityLogo iconKey={key} size={20} />
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="account-balance" className="block text-sm font-medium text-slate-700">
            Saldo inicial
          </label>
          <div className="mt-1 flex items-center rounded-lg border border-slate-300 focus-within:border-[#6063EE]">
            <span className="pl-3 text-sm text-slate-500">ARS $</span>
            <input
              id="account-balance"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={balance}
              onChange={(event) => setBalance(event.target.value)}
              className="w-full rounded-lg border-0 px-2 py-2 text-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-[#6063EE] px-4 py-2 text-sm font-semibold text-white hover:bg-[#4A4DD4] disabled:opacity-60"
          >
            {isPending ? 'Guardando…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function Accounts() {
  const { user } = useAuth()
  const isDemo = user?.is_demo === true
  const { data: accounts, isLoading, isError, error } = useAccounts()
  const createAccount = useCreateAccount()
  const updateAccount = useUpdateAccount()
  const deleteAccount = useDeleteAccount()

  const [editing, setEditing] = useState<Account | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<Account | null>(null)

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

  const handleDelete = () => {
    if (deleting === null) return
    deleteAccount.mutate(deleting.id, {
      onSuccess: () => {
        setDeleting(null)
        deleteAccount.reset()
      },
    })
  }

  return (
    <section>
      <h1 className="text-xl font-bold text-[#171B26]">Cuentas</h1>
      <p className="mt-1 text-sm text-[#464554]">
        Dónde vive tu dinero: cada movimiento se origina o termina en una cuenta.
      </p>

      {isLoading && <p className="mt-6 text-sm text-[#464554]">Cargando cuentas…</p>}
      {isError && (
        <p role="alert" className="mt-6 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]">
          {errorMessage(error)}
        </p>
      )}

      {accounts !== undefined && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {accounts.map((account) => (
            <article
              key={account.id}
              className="rounded-xl border border-[#C7C4D7]/40 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
                  <EntityLogo iconKey={account.icon_key} size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-[#171B26]">{account.name}</p>
                  <p className="text-xs text-[#464554]">{TYPE_LABELS[account.type]}</p>
                </div>
                {!isDemo && (
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        createAccount.reset()
                        updateAccount.reset()
                        setEditing(account)
                      }}
                      className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF]"
                      title="Editar cuenta"
                      aria-label={`Editar ${account.name}`}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(account)}
                      className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/40 hover:text-[#BA1A1A]"
                      title="Eliminar cuenta"
                      aria-label={`Eliminar ${account.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-3 whitespace-nowrap text-2xl font-bold tabular-nums text-[#171B26]">
                ${formatARS(account.current_balance)}
              </p>
            </article>
          ))}

          {!isDemo && (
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
          )}
        </div>
      )}

      {(creating || editing !== null) && (
        <AccountForm
          title={editing !== null ? 'Editar cuenta' : 'Agregar cuenta'}
          submitLabel={editing !== null ? 'Guardar cambios' : 'Crear cuenta'}
          isPending={createAccount.isPending || updateAccount.isPending}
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
                }
              : { name: '', type: 'cash', icon_key: 'cash', initial_balance: '0.00' }
          }
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar cuenta" onClose={() => setDeleting(null)}>
          <p className="text-sm text-[#464554]">
            ¿Eliminar la cuenta <strong>{deleting.name}</strong>? Solo es posible si todavía no
            tiene movimientos.
          </p>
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
              onClick={() => setDeleting(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleteAccount.isPending}
              className="rounded-lg bg-[#BA1A1A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:opacity-60"
            >
              {deleteAccount.isPending ? 'Eliminando…' : 'Eliminar'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  )
}
