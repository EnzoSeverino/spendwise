import { useState, type FormEvent } from 'react'
import { currencyInputLabel, type CurrencyCode } from '@/shared/lib/format'
import { EntityLogo } from '@/shared/ui/atoms/EntityLogo'
import { ACCOUNT_ICON_KEYS } from '@/shared/ui/atoms/EntityLogo.constants'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import {
  ACCOUNT_TYPES,
  ACCOUNT_TYPE_LABELS,
  type AccountInput,
  type AccountType,
} from '../domain/account.types'

interface AccountFormModalProps {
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

export function AccountFormModal({
  title,
  initial,
  submitLabel,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: AccountFormModalProps) {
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
