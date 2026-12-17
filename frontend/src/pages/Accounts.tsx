import { Pencil, Plus, Trash2, X } from 'lucide-react'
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
import { useAuth } from '../auth/store'
import { ACCOUNT_TYPE_LABELS, AccountSummaryCard } from '../components/AccountSummaryCard'
import { DemoNotice } from '../components/DemoNotice'
import { EntityLogo, ACCOUNT_ICON_KEYS } from '../components/EntityLogo'
import { Modal } from '../components/Modal'
import { UsdRateBar } from '../components/UsdRateBar'
import { errorMessage } from '../lib/errors'
import { currencyInputLabel, type CurrencyCode } from '../lib/format'

const ACCOUNT_TYPES: AccountType[] = ['cash', 'bank', 'wallet', 'card']

interface AccountFormProps {
  title: string
  initial: AccountInput
  submitLabel: string
  isPending: boolean
  /** D11: demo sessions explore the form but never submit. */
  isDemo: boolean
  error: string | null
  onSubmit: (input: AccountInput) => void
  onClose: () => void
}

function AccountForm({
  title,
  initial,
  submitLabel,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: AccountFormProps) {
  const [name, setName] = useState(initial.name)
  const [type, setType] = useState<AccountType>(initial.type)
  const [iconKey, setIconKey] = useState(initial.icon_key)
  const [balance, setBalance] = useState(initial.initial_balance)
  const [currency, setCurrency] = useState<CurrencyCode>(initial.currency)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // D11: the demo submit path is a no-op — not even Enter can fire a request.
    if (isDemo) return
    onSubmit({ name, type, icon_key: iconKey, initial_balance: balance, currency })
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
          <label htmlFor="account-name" className="block text-sm font-medium text-[#171B26]">
            Nombre
          </label>
          <input
            id="account-name"
            type="text"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
          />
        </div>

        <div>
          <label htmlFor="account-type" className="block text-sm font-medium text-[#171B26]">
            Tipo
          </label>
          <select
            id="account-type"
            value={type}
            onChange={(event) => setType(event.target.value as AccountType)}
            className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white py-3 pl-3 pr-9 text-[14px] text-[#171B26] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
          >
            {ACCOUNT_TYPES.map((option) => (
              <option key={option} value={option}>
                {ACCOUNT_TYPE_LABELS[option]}
              </option>
            ))}
          </select>
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-[#171B26]">Moneda</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                { code: 'ARS', label: 'Pesos (ARS $)' },
                { code: 'USD', label: 'Dólares (USD US$)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setCurrency(opt.code)}
                aria-pressed={currency === opt.code}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  currency === opt.code
                    ? 'border-[#4648D4] bg-[#E1E0FF] text-[#2F2EBE]'
                    : 'border-slate-200 bg-white text-[#464554] hover:border-[#4648D4]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="block text-sm font-medium text-[#171B26]">Ícono</legend>
          <div className="mt-2 grid grid-cols-5 gap-2 sm:grid-cols-6">
            {ACCOUNT_ICON_KEYS.map((key) => (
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
                <EntityLogo iconKey={key} size={24} />
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="account-balance" className="block text-sm font-medium text-[#171B26]">
            Saldo inicial
          </label>
          <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
              {currencyInputLabel(currency)}
            </span>
            <input
              id="account-balance"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={balance}
              onChange={(event) => setBalance(event.target.value)}
              className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
            />
          </div>
        </div>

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

export default function Accounts() {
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
        <AccountForm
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
            <DemoNotice />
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
