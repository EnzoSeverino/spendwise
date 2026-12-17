import { Calendar, CheckCircle2, History, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  useCreateGoal,
  useDeleteGoal,
  useGoals,
  useUpdateGoal,
  type GoalContributionKind,
  type GoalInput,
  type GoalStatus,
  type SavingsGoal,
} from '../api/goals'
import { useAuth } from '../auth/store'
import { DemoNotice } from '../components/DemoNotice'
import { GoalContributionModal } from '../components/GoalContributionModal'
import { GoalFormModal } from '../components/GoalFormModal'
import { GoalIcon } from '../components/GoalIcon'
import { Modal } from '../components/Modal'
import { errorMessage } from '../lib/errors'
import { currencyPrefix, formatMoney } from '../lib/format'
import { formatGoalDate } from '../lib/goals'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

type GoalFilter = 'all' | 'active' | 'completed'

const STATUS_BADGES: Record<GoalStatus, { label: string; className: string }> = {
  in_progress: {
    label: 'En progreso',
    className: 'bg-[#E1E0FF]/70 text-[#4648D4]',
  },
  completed: {
    label: 'Completada',
    className: 'bg-[#6FFBBE]/50 text-[#006C49]',
  },
  overdue: {
    label: 'Vencida',
    className: 'bg-[#FFDAD6] text-[#BA1A1A]',
  },
}

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

export default function Goals() {
  const { user } = useAuth()
  const { hidden } = usePrivacy()
  const isDemo = user?.is_demo === true

  const goals = useGoals()
  const createGoal = useCreateGoal()
  const updateGoal = useUpdateGoal()
  const deleteGoal = useDeleteGoal()

  const [filter, setFilter] = useState<GoalFilter>('all')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<SavingsGoal | null>(null)
  const [deleting, setDeleting] = useState<SavingsGoal | null>(null)
  const [contributing, setContributing] = useState<{
    goalId: string
    kind: GoalContributionKind
  } | null>(null)

  const displayMoney = (value: number, currency: string = 'ARS') =>
    hidden ? `${currencyPrefix(currency)} ${MASKED_AMOUNT}` : formatMoney(value, currency)

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    createGoal.reset()
    updateGoal.reset()
  }

  const handleCreate = (input: GoalInput) => {
    createGoal.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: GoalInput) => {
    if (editing === null) return
    updateGoal.mutate({ id: editing.id, input }, { onSuccess: closeForm })
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteGoal.reset()
  }

  const handleDelete = () => {
    if (deleting === null || isDemo) return
    deleteGoal.mutate(deleting.id, { onSuccess: closeDelete })
  }

  const allGoals = goals.data ?? []
  const filteredGoals = allGoals.filter((goal) => {
    if (filter === 'active') return goal.status !== 'completed'
    if (filter === 'completed') return goal.status === 'completed'
    return true
  })

  const arsGoals = allGoals.filter((goal) => goal.currency !== 'USD')
  const usdGoals = allGoals.filter((goal) => goal.currency === 'USD')
  const totalSavedArs = arsGoals.reduce((sum, goal) => sum + goal.current_amount, 0)
  const totalTargetArs = arsGoals.reduce((sum, goal) => sum + goal.target_amount, 0)
  const totalSavedUsd = usdGoals.reduce((sum, goal) => sum + goal.current_amount, 0)
  const totalTargetUsd = usdGoals.reduce((sum, goal) => sum + goal.target_amount, 0)
  const completedCount = allGoals.filter((goal) => goal.status === 'completed').length
  const baseSaved = arsGoals.length > 0 ? totalSavedArs : totalSavedUsd
  const baseTarget = arsGoals.length > 0 ? totalTargetArs : totalTargetUsd
  const globalPct =
    baseTarget > 0 ? Math.min(100, Math.round((baseSaved / baseTarget) * 1000) / 10) : 0
  const usdPct =
    totalTargetUsd > 0
      ? Math.min(100, Math.round((totalSavedUsd / totalTargetUsd) * 1000) / 10)
      : 0

  const activeContributingGoal =
    contributing !== null
      ? (allGoals.find((goal) => goal.id === contributing.goalId) ?? null)
      : null

  return (
    <section>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
            Metas de ahorro
          </h1>
          <p className="mt-1 text-[15px] text-[#464554]">
            Planificá tus objetivos y seguí tu progreso mes a mes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            createGoal.reset()
            updateGoal.reset()
            setCreating(true)
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95 md:py-2.5"
        >
          <Plus size={18} aria-hidden="true" />
          Nueva meta
        </button>
      </div>

      {goals.isLoading && (
        <div
          className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 animate-pulse"
          aria-busy="true"
          aria-label="Cargando metas de ahorro"
        >
          {[0, 1, 2].map((card) => (
            <div
              key={card}
              className="rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-[#EBEDFC]" />
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-32 rounded bg-[#EBEDFC]" />
                  <div className="h-3 w-20 rounded bg-[#EBEDFC]" />
                </div>
              </div>
              <div className="mt-5 h-2.5 w-full rounded-full bg-[#EBEDFC]" />
              <div className="mt-4 h-9 w-full rounded-lg bg-[#F2F3FF]" />
            </div>
          ))}
        </div>
      )}

      {goals.isError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FFDAD6] bg-[#FFDAD6]/40 px-4 py-3 text-sm text-[#BA1A1A]"
        >
          <span>{errorMessage(goals.error)}</span>
          <button
            type="button"
            onClick={() => void goals.refetch()}
            className="rounded-lg border border-[#BA1A1A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#BA1A1A] hover:bg-[#FFF5F6]"
          >
            Reintentar
          </button>
        </div>
      )}

      {goals.data !== undefined && allGoals.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C7C4D7] bg-white px-6 py-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E1E0FF]/70 text-[#4648D4]">
            <Target size={26} aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-[#171B26]">
            Todavía no creaste metas de ahorro
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#464554]">
            Definí un fondo de emergencia, un viaje o una compra importante para visualizar cuánto
            llevás ahorrado y cuánto te falta por mes.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6063EE]"
          >
            <Plus size={16} aria-hidden="true" />
            Crear primera meta
          </button>
        </div>
      )}

      {goals.data !== undefined && allGoals.length > 0 && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Total ahorrado
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[#006C49]">
                {arsGoals.length > 0
                  ? displayMoney(totalSavedArs, 'ARS')
                  : displayMoney(totalSavedUsd, 'USD')}
              </p>
              {arsGoals.length > 0 && usdGoals.length > 0 && (
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#006C49]">
                  + {displayMoney(totalSavedUsd, 'USD')}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Objetivo acumulado
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[#171B26]">
                {arsGoals.length > 0
                  ? displayMoney(totalTargetArs, 'ARS')
                  : displayMoney(totalTargetUsd, 'USD')}
              </p>
              {arsGoals.length > 0 && usdGoals.length > 0 && (
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#464554]">
                  + {displayMoney(totalTargetUsd, 'USD')}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Progreso global
              </p>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-display text-2xl font-semibold tabular-nums text-[#4648D4]">
                  {PERCENT_FORMATTER.format(globalPct)}%
                </span>
                <span className="text-xs text-[#464554]">
                  {arsGoals.length > 0 && usdGoals.length > 0
                    ? `ARS · ${completedCount}/${allGoals.length} compl.`
                    : `(${completedCount} de ${allGoals.length} ${allGoals.length === 1 ? 'completada' : 'completadas'})`}
                </span>
              </div>
              {arsGoals.length > 0 && usdGoals.length > 0 && (
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#4648D4]">
                  {PERCENT_FORMATTER.format(usdPct)}% USD
                </p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar metas">
            {(
              [
                { id: 'all', label: `Todas (${allGoals.length})` },
                {
                  id: 'active',
                  label: `En progreso (${allGoals.length - completedCount})`,
                },
                { id: 'completed', label: `Completadas (${completedCount})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#4648D4] text-white shadow-sm'
                      : 'border border-[#C7C4D7]/60 bg-white text-[#464554] hover:bg-[#F2F3FF]'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>

          {filteredGoals.length === 0 ? (
            <p className="mt-6 rounded-xl border border-[#C7C4D7]/40 bg-white px-5 py-8 text-center text-sm text-[#464554]">
              No hay metas en esta vista.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredGoals.map((goal) => {
                const badge = STATUS_BADGES[goal.status]
                const barColor = goal.status === 'completed' ? '#006C49' : goal.color
                return (
                  <article
                    key={goal.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                            style={{ backgroundColor: `${goal.color}1A`, color: goal.color }}
                          >
                            <GoalIcon iconKey={goal.icon_key} size={22} />
                          </span>
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-base font-semibold text-[#171B26]">
                              {goal.name}
                            </h2>
                            <span
                              className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}
                            >
                              {goal.status === 'completed' && (
                                <CheckCircle2 size={12} aria-hidden="true" />
                              )}
                              {badge.label}
                            </span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              createGoal.reset()
                              updateGoal.reset()
                              setEditing(goal)
                            }}
                            aria-label={`Editar ${goal.name}`}
                            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
                          >
                            <Pencil size={15} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteGoal.reset()
                              setDeleting(goal)
                            }}
                            aria-label={`Eliminar ${goal.name}`}
                            className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/50 hover:text-[#BA1A1A]"
                          >
                            <Trash2 size={15} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {goal.notes !== null && (
                        <p className="mt-3 line-clamp-2 text-xs text-[#464554]">{goal.notes}</p>
                      )}

                      <div className="mt-4">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="font-semibold tabular-nums text-[#171B26]">
                            {displayMoney(goal.current_amount, goal.currency)}
                          </span>
                          <span className="text-xs tabular-nums text-[#464554]">
                            de {displayMoney(goal.target_amount, goal.currency)}
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-valuenow={Math.min(100, Math.round(goal.percentage))}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Progreso de ${goal.name}`}
                          className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#EBEDFC]"
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300 motion-reduce:transition-none"
                            style={{
                              width: `${Math.min(100, goal.percentage)}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs text-[#464554]">
                          <span className="font-semibold tabular-nums text-[#171B26]">
                            {PERCENT_FORMATTER.format(goal.percentage)}%
                          </span>
                          {goal.remaining_amount > 0 ? (
                            <span className="tabular-nums">
                              Faltan {displayMoney(goal.remaining_amount, goal.currency)}
                            </span>
                          ) : (
                            <span className="font-medium text-[#006C49]">Objetivo alcanzado</span>
                          )}
                        </div>
                      </div>

                      {(goal.target_date !== null || goal.monthly_suggested !== null) && (
                        <div className="mt-3 space-y-1 rounded-lg bg-[#F8F8FF] px-3 py-2 text-xs text-[#464554]">
                          {goal.target_date !== null && (
                            <p className="flex items-center gap-1.5">
                              <Calendar size={13} aria-hidden="true" className="text-[#4648D4]" />
                              Fecha objetivo: {formatGoalDate(goal.target_date)}
                            </p>
                          )}
                          {goal.monthly_suggested !== null && (
                            <p>
                              Sugerido:{' '}
                              <strong className="tabular-nums text-[#171B26]">
                                {displayMoney(goal.monthly_suggested, goal.currency)}/mes
                              </strong>
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 flex items-center gap-2 border-t border-[#C7C4D7]/40 pt-4">
                      <button
                        type="button"
                        onClick={() => setContributing({ goalId: goal.id, kind: 'deposit' })}
                        className="flex-1 rounded-lg bg-[#4648D4] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#6063EE]"
                      >
                        Aportar
                      </button>
                      <button
                        type="button"
                        onClick={() => setContributing({ goalId: goal.id, kind: 'withdraw' })}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7C4D7]/70 bg-white px-3 py-2 text-xs font-semibold text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
                      >
                        <History size={13} aria-hidden="true" />
                        Movimientos
                        {goal.contributions_count > 0 && (
                          <span className="rounded-full bg-[#EBEDFC] px-1.5 py-0.5 text-[10px] font-semibold text-[#4648D4]">
                            {goal.contributions_count}
                          </span>
                        )}
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}

      {(creating || editing !== null) && (
        <GoalFormModal
          goal={editing}
          isPending={createGoal.isPending || updateGoal.isPending}
          isDemo={isDemo}
          error={editing !== null ? updateGoal.error : createGoal.error}
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {activeContributingGoal !== null && contributing !== null && (
        <GoalContributionModal
          goal={activeContributingGoal}
          initialKind={contributing.kind}
          isDemo={isDemo}
          onClose={() => setContributing(null)}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar meta" onClose={closeDelete}>
          <div className="space-y-4">
            <DemoNotice />
            {deleteGoal.isError && (
              <p
                role="alert"
                className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
              >
                {errorMessage(deleteGoal.error)}
              </p>
            )}
            <p className="text-sm text-[#464554]">
              ¿Seguro que querés eliminar la meta{' '}
              <strong className="text-[#171B26]">{deleting.name}</strong> y todo su historial de
              aportes? Esta acción no se puede deshacer.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeDelete}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteGoal.isPending || isDemo}
                className="rounded-lg bg-[#BA1A1A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleteGoal.isPending ? 'Eliminando…' : 'Eliminar meta'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
