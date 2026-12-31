import { useState, type FormEvent } from 'react'
import { useAccounts } from '@/features/accounts/application/useAccounts'
import { useCategories } from '@/features/categories/application/useCategories'
import { todayLocalIso } from '@/features/goals/domain/goal.helpers'
import { errorMessage } from '@/shared/lib/errors'
import { currencyInputLabel } from '@/shared/lib/format'
import { EntityLogo } from '@/shared/ui/atoms/EntityLogo'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import { FREQUENCY_OPTIONS } from '../domain/recurring.helpers'
import type {
  RecurringFrequency,
  RecurringRule,
  RecurringRuleInput,
  RecurringType,
} from '../domain/recurring.types'

const FIELD_CLASSES =
  'mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2'

interface RecurringFormModalProps {
  rule: RecurringRule | null
  isPending: boolean
  isDemo: boolean
  error: unknown | null
  onSubmit: (input: RecurringRuleInput) => void
  onClose: () => void
}

export function RecurringFormModal({
  rule,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: RecurringFormModalProps) {
  const editing = rule !== null
  const { data: accounts } = useAccounts()
  const { data: categories } = useCategories()

  const accountOptions: Array<{
    id: string
    name: string
    icon_key: string
    currency: string
    isArchived?: boolean
  }> = (accounts ?? []).map((acc) => ({
    id: acc.id,
    name: acc.name,
    icon_key: acc.icon_key,
    currency: acc.currency,
  }))
  if (editing && !accountOptions.some((acc) => acc.id === rule.account.id)) {
    accountOptions.push({
      id: rule.account.id,
      name: rule.account.name,
      icon_key: rule.account.icon_key,
      currency: rule.currency,
      isArchived: true,
    })
  }

  const [type, setType] = useState<RecurringType>(rule?.type ?? 'expense')
  const [description, setDescription] = useState(rule?.description ?? '')
  const [amount, setAmount] = useState(rule !== null ? rule.amount.toFixed(2) : '')
  const [accountId, setAccountId] = useState(rule?.account.id ?? accountOptions[0]?.id ?? '')
  const [categoryId, setCategoryId] = useState(rule?.category.id ?? '')
  const [frequency, setFrequency] = useState<RecurringFrequency>(rule?.frequency ?? 'monthly')
  const [nextRunDate, setNextRunDate] = useState(rule?.next_run_date ?? todayLocalIso())
  const [endDate, setEndDate] = useState(rule?.end_date ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  const filteredCategories: Array<{ id: string; name: string; isArchived?: boolean }> = (
    categories ?? []
  ).filter((category) => category.is_active && category.type === type)
  if (
    editing &&
    rule.category.type === type &&
    !filteredCategories.some((cat) => cat.id === rule.category.id)
  ) {
    filteredCategories.push({
      id: rule.category.id,
      name: rule.category.name,
      isArchived: true,
    })
  }

  const effectiveAccountId = accountOptions.some((acc) => acc.id === accountId)
    ? accountId
    : (accountOptions[0]?.id ?? '')
  const effectiveCategoryId = filteredCategories.some((cat) => cat.id === categoryId)
    ? categoryId
    : (filteredCategories[0]?.id ?? '')
  const selectedAccount = accountOptions.find((acc) => acc.id === effectiveAccountId)

  const handleTypeChange = (nextType: RecurringType) => {
    setType(nextType)
    const nextCats = (categories ?? []).filter((cat) => cat.is_active && cat.type === nextType)
    setCategoryId(nextCats[0]?.id ?? '')
    setLocalError(null)
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return

    const trimmed = description.trim()
    if (!trimmed) {
      setLocalError('Ingresá una descripción (ej: Netflix, Alquiler)')
      return
    }
    if (!effectiveAccountId || !effectiveCategoryId) {
      setLocalError('Seleccioná una cuenta y una categoría activas')
      return
    }
    if (!(Number(amount) > 0)) {
      setLocalError('El monto debe ser mayor a cero')
      return
    }
    if (endDate !== '' && endDate < nextRunDate) {
      setLocalError('La fecha de fin no puede ser anterior al próximo vencimiento')
      return
    }
    setLocalError(null)
    onSubmit({
      type,
      amount,
      description: trimmed,
      account_id: effectiveAccountId,
      category_id: effectiveCategoryId,
      frequency,
      next_run_date: nextRunDate,
      end_date: endDate === '' ? null : endDate,
    })
  }

  const displayedError = localError ?? (error !== null ? errorMessage(error) : null)

  return (
    <Modal title={editing ? 'Editar recurrencia' : 'Nueva recurrencia'} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <DemoNotice isDemo={isDemo} />
        {displayedError !== null && (
          <p
            role="alert"
            className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
          >
            {displayedError}
          </p>
        )}

        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Tipo</legend>
          <div className="mt-1 grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => handleTypeChange(option)}
                aria-pressed={type === option}
                className={`rounded-lg border px-3 py-2.5 text-sm font-semibold md:py-2 ${
                  type === option
                    ? 'border-[#4648D4] bg-[#E1E0FF] text-[#2F2EBE]'
                    : 'border-slate-200 bg-white text-[#464554] hover:border-[#4648D4]'
                }`}
              >
                {option === 'expense' ? 'Gasto recurrente' : 'Ingreso recurrente'}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <label htmlFor="rec-description" className="block text-sm font-medium text-slate-700">
            Descripción
          </label>
          <input
            id="rec-description"
            type="text"
            maxLength={140}
            required
            placeholder="Ej: Netflix, Alquiler, Sueldo, Gimnasio"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className={FIELD_CLASSES}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rec-amount" className="block text-sm font-medium text-slate-700">
              Monto
            </label>
            <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
              <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
                {currencyInputLabel(selectedAccount?.currency)}
              </span>
              <input
                id="rec-amount"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="rec-frequency" className="block text-sm font-medium text-slate-700">
              Frecuencia
            </label>
            <select
              id="rec-frequency"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value as RecurringFrequency)}
              className={FIELD_CLASSES}
            >
              {FREQUENCY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rec-category" className="block text-sm font-medium text-slate-700">
              Categoría
            </label>
            <select
              id="rec-category"
              required
              value={effectiveCategoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={FIELD_CLASSES}
            >
              {filteredCategories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.isArchived ? `${category.name} (archivada)` : category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="rec-account" className="block text-sm font-medium text-slate-700">
              Cuenta
            </label>
            <div className="sw-field-group mt-1 flex items-center gap-2 rounded-lg border border-[#C7C4D7]/50 bg-white pr-3 focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F2F3FF]">
                <EntityLogo iconKey={selectedAccount?.icon_key ?? 'cash'} size={22} />
              </span>
              <select
                id="rec-account"
                required
                value={effectiveAccountId}
                onChange={(event) => setAccountId(event.target.value)}
                className="sw-inner-input w-full border-0 bg-transparent py-3 text-[14px] text-[#171B26] focus:outline-none md:py-2"
              >
                {accountOptions.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.isArchived
                      ? `${account.name} (${account.currency} · archivada)`
                      : `${account.name} (${account.currency})`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="rec-next-date" className="block text-sm font-medium text-slate-700">
              Próximo vencimiento
            </label>
            <input
              id="rec-next-date"
              type="date"
              required
              value={nextRunDate}
              onChange={(event) => setNextRunDate(event.target.value)}
              className={FIELD_CLASSES}
            />
          </div>

          <div>
            <label htmlFor="rec-end-date" className="block text-sm font-medium text-slate-700">
              Fecha límite <span className="text-xs font-normal text-[#767586]">(opcional)</span>
            </label>
            <input
              id="rec-end-date"
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className={FIELD_CLASSES}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 md:py-2"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={isPending || isDemo}
            className="rounded-lg bg-[#4648D4] px-4 py-3 text-sm font-semibold text-white hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60 md:py-2"
          >
            {isPending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear recurrencia'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
