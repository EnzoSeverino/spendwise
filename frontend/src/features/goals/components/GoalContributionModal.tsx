import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage } from '@/shared/lib/errors'
import { currencyInputLabel, currencyPrefix, formatMoney } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import { useAddGoalContribution, useGoalContributions } from '../application/useGoals'
import { formatGoalDate, todayLocalIso } from '../domain/goal.helpers'
import type { GoalContributionKind, SavingsGoal } from '../domain/goal.types'

const ARS_QUICK_AMOUNTS = [10000, 50000, 100000]
const USD_QUICK_AMOUNTS = [50, 100, 500]

interface GoalContributionModalProps {
  goal: SavingsGoal
  initialKind: GoalContributionKind
  isDemo: boolean
  onClose: () => void
}

export function GoalContributionModal({
  goal,
  initialKind,
  isDemo,
  onClose,
}: GoalContributionModalProps) {
  const { hidden } = usePrivacy()
  const [kind, setKind] = useState<GoalContributionKind>(initialKind)
  const [amount, setAmount] = useState('')
  const [contributionDate, setContributionDate] = useState(todayLocalIso)
  const [note, setNote] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)

  const addContribution = useAddGoalContribution()
  const history = useGoalContributions(goal.id)

  const displayMoney = (value: number) =>
    hidden ? `${currencyPrefix(goal.currency)} ${MASKED_AMOUNT}` : formatMoney(value, goal.currency)

  const handleKindChange = (nextKind: GoalContributionKind) => {
    setKind(nextKind)
    setLocalError(null)
    addContribution.reset()
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isDemo) return

    const numeric = Number(amount)
    if (!(numeric > 0) || !Number.isFinite(numeric)) {
      setLocalError('Ingresá un monto mayor a cero')
      return
    }
    if (kind === 'withdraw' && numeric > goal.current_amount) {
      setLocalError('No podés retirar más de lo acumulado en la meta')
      return
    }
    setLocalError(null)
    addContribution.mutate(
      {
        goalId: goal.id,
        input: {
          amount,
          kind,
          contribution_date: contributionDate === '' ? null : contributionDate,
          note: note.trim() === '' ? null : note.trim(),
        },
      },
      {
        onSuccess: () => {
          setAmount('')
          setNote('')
        },
      },
    )
  }

  const displayedError =
    localError ?? (addContribution.isError ? errorMessage(addContribution.error) : null)

  return (
    <Modal title={goal.name} onClose={onClose}>
      <div className="space-y-5">
        <DemoNotice isDemo={isDemo} />

        <div className="rounded-xl border border-[#C7C4D7]/50 bg-[#F8F8FF] px-4 py-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#464554]">
            <span>Acumulado actual</span>
            <span>Objetivo</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <span className="font-display text-lg font-semibold tabular-nums text-[#171B26]">
              {displayMoney(goal.current_amount)}
            </span>
            <span className="text-sm font-medium tabular-nums text-[#464554]">
              {displayMoney(goal.target_amount)}
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div
            role="group"
            aria-label="Tipo de movimiento"
            className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#F2F3FF] p-1"
          >
            <button
              type="button"
              onClick={() => handleKindChange('deposit')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                kind === 'deposit'
                  ? 'bg-white text-[#006C49] shadow-sm'
                  : 'text-[#464554] hover:text-[#171B26]'
              }`}
            >
              Aportar
            </button>
            <button
              type="button"
              onClick={() => handleKindChange('withdraw')}
              className={`rounded-md py-2 text-sm font-semibold transition-colors ${
                kind === 'withdraw'
                  ? 'bg-white text-[#BA1A1A] shadow-sm'
                  : 'text-[#464554] hover:text-[#171B26]'
              }`}
            >
              Retirar
            </button>
          </div>

          {displayedError !== null && (
            <p
              role="alert"
              className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
            >
              {displayedError}
            </p>
          )}

          {kind === 'deposit' && (
            <div className="flex flex-wrap gap-2">
              {(goal.currency === 'USD' ? USD_QUICK_AMOUNTS : ARS_QUICK_AMOUNTS).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAmount(preset.toFixed(2))}
                  className="rounded-full border border-[#C7C4D7]/70 bg-white px-3 py-1 text-xs font-medium text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
                >
                  +{formatMoney(preset, goal.currency)}
                </button>
              ))}
              {goal.remaining_amount > 0 && (
                <button
                  type="button"
                  onClick={() => setAmount(goal.remaining_amount.toFixed(2))}
                  className="rounded-full border border-[#4648D4]/40 bg-[#E1E0FF]/50 px-3 py-1 text-xs font-semibold text-[#4648D4] hover:bg-[#E1E0FF]"
                >
                  Completar ({displayMoney(goal.remaining_amount)})
                </button>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="contrib-amount" className="block text-sm font-medium text-slate-700">
                Monto
              </label>
              <div className="sw-field-group mt-1 flex items-center rounded-lg border border-[#C7C4D7]/50 bg-white focus-within:border-[#6366F1] focus-within:ring-[3px] focus-within:ring-[#6366F1]/15">
                <span className="shrink-0 whitespace-nowrap pl-3 text-sm text-[#64748B]">
                  {currencyInputLabel(goal.currency)}
                </span>
                <input
                  id="contrib-amount"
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
              <label htmlFor="contrib-date" className="block text-sm font-medium text-slate-700">
                Fecha
              </label>
              <input
                id="contrib-date"
                type="date"
                value={contributionDate}
                onChange={(event) => setContributionDate(event.target.value)}
                className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contrib-note" className="block text-sm font-medium text-slate-700">
              Nota <span className="text-xs font-normal text-[#767586]">(opcional)</span>
            </label>
            <input
              id="contrib-note"
              type="text"
              maxLength={160}
              placeholder="Ej: Ahorro de diciembre"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[#C7C4D7]/50 bg-white px-3 py-3 text-[14px] text-[#171B26] placeholder:text-[#767586] focus:border-[#6366F1] focus:outline-none focus:ring-[3px] focus:ring-[#6366F1]/15 md:py-2"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 md:py-2"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={addContribution.isPending || isDemo}
              className="rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6063EE] disabled:cursor-not-allowed disabled:opacity-60 md:py-2"
            >
              {addContribution.isPending
                ? 'Registrando…'
                : kind === 'deposit'
                  ? 'Registrar aporte'
                  : 'Registrar retiro'}
            </button>
          </div>
        </form>

        <div className="border-t border-[#C7C4D7]/40 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#767586]">
            Últimos movimientos
          </h3>
          {history.isLoading && (
            <div className="mt-2 space-y-2 animate-pulse">
              <div className="h-9 rounded-lg bg-[#EBEDFC]" />
              <div className="h-9 rounded-lg bg-[#EBEDFC]" />
            </div>
          )}
          {history.isError && (
            <p className="mt-2 text-xs text-[#BA1A1A]">{errorMessage(history.error)}</p>
          )}
          {history.data !== undefined && history.data.length === 0 && (
            <p className="mt-2 text-xs text-[#464554]">
              Todavía no hay aportes ni retiros registrados en esta meta.
            </p>
          )}
          {history.data !== undefined && history.data.length > 0 && (
            <ul className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
              {history.data.map((item) => {
                const isDeposit = item.kind === 'deposit'
                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#C7C4D7]/40 bg-white px-3 py-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                          isDeposit
                            ? 'bg-[#6FFBBE]/40 text-[#006C49]'
                            : 'bg-[#FFDAD6]/60 text-[#BA1A1A]'
                        }`}
                      >
                        {isDeposit ? (
                          <ArrowUpRight size={14} aria-hidden="true" />
                        ) : (
                          <ArrowDownLeft size={14} aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#171B26]">
                          {item.note ?? (isDeposit ? 'Aporte' : 'Retiro')}
                        </p>
                        <p className="text-[11px] text-[#767586]">
                          {formatGoalDate(item.contribution_date)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        isDeposit ? 'text-[#006C49]' : 'text-[#BA1A1A]'
                      }`}
                    >
                      {isDeposit ? '+' : '-'}
                      {displayMoney(item.amount)}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
