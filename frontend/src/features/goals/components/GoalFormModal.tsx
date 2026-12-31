import { useState, type FormEvent } from 'react'
import { errorMessage } from '@/shared/lib/errors'
import { currencyInputLabel, type CurrencyCode } from '@/shared/lib/format'
import { GoalIcon } from '@/shared/ui/atoms/GoalIcon'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import { GOAL_COLOR_PRESETS, GOAL_ICON_OPTIONS } from '../domain/goal.helpers'
import type { GoalInput, SavingsGoal } from '../domain/goal.types'

const INPUT_CLASSES =
  'mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2'

interface GoalFormModalProps {
  goal: SavingsGoal | null
  isPending: boolean
  isDemo: boolean
  error: unknown | null
  onSubmit: (input: GoalInput) => void
  onClose: () => void
}

export function GoalFormModal({
  goal,
  isPending,
  isDemo,
  error,
  onSubmit,
  onClose,
}: GoalFormModalProps) {
  const editing = goal !== null
  const [name, setName] = useState(goal?.name ?? '')
  const [targetAmount, setTargetAmount] = useState(
    goal !== null ? goal.target_amount.toFixed(2) : '',
  )
  const [currentAmount, setCurrentAmount] = useState(
    goal !== null ? goal.current_amount.toFixed(2) : '0.00',
  )
  const [currency, setCurrency] = useState<CurrencyCode>(
    (goal?.currency as CurrencyCode | undefined) ?? 'ARS',
  )
  const [targetDate, setTargetDate] = useState(goal?.target_date ?? '')
  const [iconKey, setIconKey] = useState(goal?.icon_key ?? 'piggy-bank')
  const [color, setColor] = useState(goal?.color ?? '#4648D4')
  const [notes, setNotes] = useState(goal?.notes ?? '')
  const [localError, setLocalError] = useState<string | null>(null)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return

    const trimmedName = name.trim()
    if (!trimmedName) {
      setLocalError('Ingresá un nombre para la meta')
      return
    }
    if (!(Number(targetAmount) > 0)) {
      setLocalError('El monto objetivo debe ser mayor a cero')
      return
    }
    if (Number(currentAmount) < 0 || !Number.isFinite(Number(currentAmount))) {
      setLocalError('El monto acumulado no puede ser negativo')
      return
    }
    setLocalError(null)
    onSubmit({
      name: trimmedName,
      target_amount: targetAmount,
      current_amount: currentAmount === '' ? '0.00' : currentAmount,
      currency,
      target_date: targetDate === '' ? null : targetDate,
      icon_key: iconKey,
      color,
      notes: notes.trim() === '' ? null : notes.trim(),
    })
  }

  const displayedError = localError ?? (error !== null ? errorMessage(error) : null)

  return (
    <Modal title={editing ? 'Editar meta de ahorro' : 'Nueva meta de ahorro'} onClose={onClose}>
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

        <div>
          <label htmlFor="goal-name" className="block text-sm font-medium text-slate-700">
            Nombre
          </label>
          <input
            id="goal-name"
            type="text"
            maxLength={100}
            required
            placeholder="Ej: Fondo de emergencia, Viaje, Auto"
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={INPUT_CLASSES}
          />
        </div>

        <fieldset>
          <legend className="block text-sm font-medium text-slate-700">Moneda</legend>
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="goal-target" className="block text-sm font-medium text-slate-700">
              Monto objetivo
            </label>
            <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
              <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
                {currencyInputLabel(currency)}
              </span>
              <input
                id="goal-target"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                required
                value={targetAmount}
                onChange={(event) => setTargetAmount(event.target.value)}
                className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-current" className="block text-sm font-medium text-slate-700">
              {editing ? 'Monto acumulado' : 'Ahorro inicial'}
            </label>
            <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
              <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
                {currencyInputLabel(currency)}
              </span>
              <input
                id="goal-current"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                required
                value={currentAmount}
                onChange={(event) => setCurrentAmount(event.target.value)}
                className="sw-inner-input w-full rounded-lg border-0 bg-transparent px-2 py-3 text-[14px] tabular-nums text-[#171B26] focus:outline-none md:py-2"
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="goal-date" className="block text-sm font-medium text-slate-700">
            Fecha objetivo <span className="text-xs font-normal text-[#767586]">(opcional)</span>
          </label>
          <input
            id="goal-date"
            type="date"
            value={targetDate}
            onChange={(event) => setTargetDate(event.target.value)}
            className={INPUT_CLASSES}
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700">Ícono</span>
          <div className="mt-1.5 grid grid-cols-5 gap-2">
            {GOAL_ICON_OPTIONS.map((option) => {
              const selected = iconKey === option.key
              return (
                <button
                  key={option.key}
                  type="button"
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={selected}
                  onClick={() => setIconKey(option.key)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-[11px] transition-colors ${
                    selected
                      ? 'border-[#4648D4] bg-[#E1E0FF]/50 font-semibold text-[#4648D4]'
                      : 'border-[#C7C4D7]/50 bg-white text-[#464554] hover:bg-[#F2F3FF]'
                  }`}
                >
                  <GoalIcon iconKey={option.key} size={18} />
                  <span className="max-w-full truncate px-1">{option.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700">Color</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {GOAL_COLOR_PRESETS.map((preset) => {
              const selected = color.toUpperCase() === preset.toUpperCase()
              return (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Color ${preset}`}
                  aria-pressed={selected}
                  onClick={() => setColor(preset)}
                  className={`h-8 w-8 rounded-full border-2 transition-transform ${
                    selected ? 'scale-110 border-[#171B26]' : 'border-transparent hover:scale-105'
                  }`}
                  style={{ backgroundColor: preset }}
                />
              )
            })}
          </div>
        </div>

        <div>
          <label htmlFor="goal-notes" className="block text-sm font-medium text-slate-700">
            Notas <span className="text-xs font-normal text-[#767586]">(opcional)</span>
          </label>
          <input
            id="goal-notes"
            type="text"
            maxLength={255}
            placeholder="Ej: Separar 15% del sueldo cada mes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            className={INPUT_CLASSES}
          />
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
            {isPending ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear meta'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
