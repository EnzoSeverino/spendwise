import { useState, type FormEvent } from 'react'
import {
  currencyInputLabel,
  currencyPrefix,
  formatARS,
  type CurrencyCode,
} from '@/shared/lib/format'
import { EntityLogo } from '@/shared/ui/atoms/EntityLogo'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import { INSTALLMENT_PRESETS } from '../domain/transaction.helpers'
import type {
  FormAccountOption,
  FormCategoryOption,
  TransactionInput,
  TransactionType,
} from '../domain/transaction.types'

const FIELD_CLASSES =
  'w-full rounded-lg border border-[#C7C4D7]/50 bg-white text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15'
const SELECT_CLASSES = `${FIELD_CLASSES} py-3 md:py-2 pl-3 pr-9`

interface TransactionFormModalProps {
  title: string
  initial: TransactionInput
  categories: FormCategoryOption[]
  accounts: FormAccountOption[]
  submitLabel: string
  allowInstallments: boolean
  isPending: boolean
  /** D11: demo sessions explore the form but never submit. */
  isDemo: boolean
  error: string | null
  onSubmit: (input: TransactionInput) => void
  onClose: () => void
}

export function TransactionFormModal({
  title,
  initial,
  categories,
  accounts,
  submitLabel,
  allowInstallments,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: TransactionFormModalProps) {
  // US-07: the type toggle drives which categories (or transfer accounts) are offered.
  const [type, setType] = useState<TransactionType>(initial.type)
  const [categoryId, setCategoryId] = useState(initial.category_id ?? '')
  const [accountId, setAccountId] = useState(initial.account_id)
  const [destinationAccountId, setDestinationAccountId] = useState(
    initial.destination_account_id ?? '',
  )
  const [amount, setAmount] = useState(initial.amount)
  const [transactionDate, setTransactionDate] = useState(initial.transaction_date)
  const [description, setDescription] = useState(initial.description ?? '')
  const [installments, setInstallments] = useState(1)
  const [amountIsTotal, setAmountIsTotal] = useState(true)
  const [localError, setLocalError] = useState<string | null>(null)

  const isTransfer = type === 'transfer'
  const typeCategories = categories.filter((category) => category.type === type)
  const effectiveCategoryId = typeCategories.some((category) => category.id === categoryId)
    ? categoryId
    : (typeCategories[0]?.id ?? '')
  const effectiveAccountId = accounts.some((account) => account.id === accountId)
    ? accountId
    : (accounts[0]?.id ?? '')
  const selectedAccount = accounts.find((account) => account.id === effectiveAccountId)
  const accountCurrency: CurrencyCode = selectedAccount?.currency ?? 'ARS'
  const destinationOptions = accounts.filter(
    (account) => account.id !== effectiveAccountId && account.currency === accountCurrency,
  )
  const effectiveDestinationAccountId = destinationOptions.some(
    (account) => account.id === destinationAccountId,
  )
    ? destinationAccountId
    : (destinationOptions[0]?.id ?? '')
  const selectedDestinationAccount = destinationOptions.find(
    (account) => account.id === effectiveDestinationAccountId,
  )

  const handleType = (next: TransactionType) => {
    setType(next)
    if (next !== 'transfer') {
      const options = categories.filter((category) => category.type === next)
      if (!options.some((category) => category.id === categoryId)) {
        setCategoryId(options[0]?.id ?? '')
      }
    }
    setLocalError(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    // D11: the demo submit path is a no-op — not even Enter can fire a request.
    if (isDemo) return
    if (isTransfer) {
      if (destinationOptions.length === 0) {
        setLocalError(
          `Necesitás otra cuenta activa en ${accountCurrency} para transferir entre la misma moneda`,
        )
        return
      }
      if (!effectiveAccountId || !effectiveDestinationAccountId) {
        setLocalError('Seleccioná la cuenta de origen y destino')
        return
      }
      if (effectiveAccountId === effectiveDestinationAccountId) {
        setLocalError('La cuenta de origen y destino deben ser distintas')
        return
      }
    } else if (!effectiveAccountId || !effectiveCategoryId) {
      setLocalError('Seleccioná una cuenta y una categoría válidas')
      return
    }
    if (!(Number(amount) > 0)) {
      setLocalError('El monto debe ser mayor a cero')
      return
    }
    const useInstallments = allowInstallments && type === 'expense' && installments > 1
    if (
      useInstallments &&
      (!Number.isInteger(installments) || installments < 2 || installments > 60)
    ) {
      setLocalError('La cantidad de cuotas debe estar entre 2 y 60')
      return
    }
    if (useInstallments && amountIsTotal && Number(amount) / installments < 0.01) {
      setLocalError('El monto por cuota debe ser mayor a cero')
      return
    }
    setLocalError(null)
    onSubmit({
      type,
      amount,
      transaction_date: transactionDate,
      account_id: effectiveAccountId,
      category_id: isTransfer ? null : effectiveCategoryId,
      destination_account_id: isTransfer ? effectiveDestinationAccountId : null,
      description: description === '' ? null : description,
      ...(useInstallments ? { installments, amount_is_total: amountIsTotal } : {}),
    })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <DemoNotice isDemo={isDemo} />
        {(localError ?? error) !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {localError ?? error}
          </p>
        )}

        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Tipo</legend>
          <div className="mt-1 grid grid-cols-3 gap-2">
            {(['expense', 'income', 'transfer'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleType(option)}
                aria-pressed={type === option}
                className={`rounded-lg border px-2.5 py-3 md:py-2 text-sm font-semibold ${
                  type === option
                    ? 'border-[#4648D4] bg-[#E1E0FF] text-[#2F2EBE]'
                    : 'border-slate-200 bg-white text-[#464554] hover:border-[#4648D4]'
                }`}
              >
                {option === 'expense' ? 'Gasto' : option === 'income' ? 'Ingreso' : 'Transferencia'}
              </button>
            ))}
          </div>
        </fieldset>

        {!isTransfer && (
          <div>
            <label htmlFor="transaction-category" className="block text-sm font-medium text-slate-700">
              Categoría
            </label>
            <select
              id="transaction-category"
              required
              value={effectiveCategoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={`mt-1 ${SELECT_CLASSES}`}
            >
              {typeCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.isArchived ? `${category.name} (archivada)` : category.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="transaction-account" className="block text-sm font-medium text-slate-700">
            {isTransfer ? 'Cuenta origen' : 'Cuenta'}
          </label>
          <div className="sw-field-group mt-1 flex items-center gap-2 rounded-lg border border-[#C7C4D7]/50 bg-white pr-3 focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
              {/* Native <option> cannot host SVGs: the logo renders beside the select. */}
              <EntityLogo iconKey={selectedAccount?.icon_key ?? 'cash'} size={22} />
            </span>
            <select
              id="transaction-account"
              required
              value={effectiveAccountId}
              onChange={(event) => setAccountId(event.target.value)}
              className="sw-inner-input w-full border-0 bg-transparent py-3 md:py-2 text-[14px] text-[#171B26] focus:outline-none"
            >
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.isArchived
                    ? `${account.name} (${account.currency} · archivada)`
                    : `${account.name} (${account.currency})`}
                </option>
              ))}
            </select>
          </div>
          <p className="mt-1 text-[11px] text-[#767586]">
            Moneda del movimiento:{' '}
            <strong className="font-semibold text-[#464554]">{accountCurrency}</strong> (según la
            cuenta elegida)
          </p>
        </div>

        {isTransfer && (
          <div>
            <label
              htmlFor="transaction-destination-account"
              className="block text-sm font-medium text-slate-700"
            >
              Cuenta destino
            </label>
            {destinationOptions.length === 0 ? (
              <p className="mt-1 rounded-lg border border-[#C7C4D7]/50 bg-[#F2F3FF]/60 px-3 py-2 text-xs text-[#464554]">
                Necesitás al menos dos cuentas activas en {accountCurrency} para registrar una
                transferencia.
              </p>
            ) : (
              <div className="sw-field-group mt-1 flex items-center gap-2 rounded-lg border border-[#C7C4D7]/50 bg-white pr-3 focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
                  <EntityLogo iconKey={selectedDestinationAccount?.icon_key ?? 'cash'} size={22} />
                </span>
                <select
                  id="transaction-destination-account"
                  required
                  value={effectiveDestinationAccountId}
                  onChange={(event) => setDestinationAccountId(event.target.value)}
                  className="sw-inner-input w-full border-0 bg-transparent py-3 md:py-2 text-[14px] text-[#171B26] focus:outline-none"
                >
                  {destinationOptions.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.isArchived
                        ? `${account.name} (${account.currency} · archivada)`
                        : `${account.name} (${account.currency})`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="transaction-amount" className="block text-sm font-medium text-slate-700">
            Monto
          </label>
          <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
            <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
              {currencyInputLabel(accountCurrency)}
            </span>
            <input
              id="transaction-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              required
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
            />
          </div>
        </div>

        {allowInstallments && type === 'expense' && (
          <div className="space-y-3 rounded-xl border border-[#C7C4D7]/50 bg-[#F8F8FF] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-[#464554]">
                Plan de cuotas
              </span>
              <div className="flex items-center gap-1.5">
                {INSTALLMENT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setInstallments(preset)}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                      installments === preset
                        ? 'bg-[#4648D4] text-white'
                        : 'border border-[#C7C4D7]/70 bg-white text-[#464554] hover:bg-[#F2F3FF]'
                    }`}
                  >
                    {preset === 1 ? '1 pago' : `${preset}x`}
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={60}
                  aria-label="Cantidad personalizada de cuotas"
                  value={installments}
                  onChange={(event) => {
                    const parsed = Number.parseInt(event.target.value, 10)
                    setInstallments(Number.isNaN(parsed) ? 1 : Math.min(60, Math.max(1, parsed)))
                  }}
                  className="w-14 rounded-md border border-[#C7C4D7]/70 bg-white px-2 py-1 text-center text-xs font-semibold tabular-nums text-[#171B26]"
                />
              </div>
            </div>

            {installments > 1 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#464554]">El monto ingresado es:</span>
                  <div className="inline-flex rounded-lg bg-[#EBEDFC] p-0.5">
                    <button
                      type="button"
                      onClick={() => setAmountIsTotal(true)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        amountIsTotal ? 'bg-white text-[#4648D4] shadow-sm' : 'text-[#464554]'
                      }`}
                    >
                      Total de la compra
                    </button>
                    <button
                      type="button"
                      onClick={() => setAmountIsTotal(false)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        !amountIsTotal ? 'bg-white text-[#4648D4] shadow-sm' : 'text-[#464554]'
                      }`}
                    >
                      Por cuota
                    </button>
                  </div>
                </div>
                {Number(amount) > 0 && (
                  <p className="text-xs text-[#464554]">
                    Se generarán{' '}
                    <strong className="text-[#171B26]">{installments} cuotas mensuales</strong> de{' '}
                    <strong className="tabular-nums text-[#171B26]">
                      {currencyPrefix(accountCurrency)}{' '}
                      {formatARS(
                        amountIsTotal ? Number(amount) / installments : Number(amount),
                      )}
                    </strong>{' '}
                    (total{' '}
                    <strong className="tabular-nums text-[#171B26]">
                      {currencyPrefix(accountCurrency)}{' '}
                      {formatARS(
                        amountIsTotal ? Number(amount) : Number(amount) * installments,
                      )}
                    </strong>
                    ).
                  </p>
                )}
              </>
            )}
          </div>
        )}

        <div>
          <label
            htmlFor="transaction-date"
            className="block text-sm font-medium text-slate-700"
          >
            Fecha
          </label>
          <input
            id="transaction-date"
            type="date"
            required
            value={transactionDate}
            onChange={(event) => setTransactionDate(event.target.value)}
            className={`mt-1 ${FIELD_CLASSES} px-3 py-3 md:py-2`}
          />
        </div>

        <div>
          <label
            htmlFor="transaction-description"
            className="block text-sm font-medium text-slate-700"
          >
            Descripción
          </label>
          <input
            id="transaction-description"
            type="text"
            maxLength={140}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Opcional, hasta 140 caracteres"
            className={`mt-1 ${FIELD_CLASSES} px-3 py-3 md:py-2`}
          />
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
