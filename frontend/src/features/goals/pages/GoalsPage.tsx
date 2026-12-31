import { Plus, Target } from 'lucide-react'
import { useState } from 'react'
import { useAuth } from '@/features/auth/application/AuthContext'
import { errorMessage } from '@/shared/lib/errors'
import { currencyPrefix, formatMoney } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { DemoNotice } from '@/shared/ui/molecules/DemoNotice'
import { Modal } from '@/shared/ui/molecules/Modal'
import {
  useCreateGoal,
  useDeleteGoal,
  useGoals,
  useUpdateGoal,
} from '../application/useGoals'
import { GoalCard } from '../components/GoalCard'
import { GoalContributionModal } from '../components/GoalContributionModal'
import { GoalFormModal } from '../components/GoalFormModal'
import type {
  GoalContributionKind,
  GoalFilter,
  GoalInput,
  SavingsGoal,
} from '../domain/goal.types'

const PERCENT_FORMATTER = new Intl.NumberFormat('es-AR', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
})

export default function GoalsPage() {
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
                { id: 'active', label: `En progreso (${allGoals.length - completedCount})` },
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
              {filteredGoals.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  displayMoney={displayMoney}
                  onEdit={(target) => {
                    createGoal.reset()
                    updateGoal.reset()
                    setEditing(target)
                  }}
                  onDelete={(target) => {
                    deleteGoal.reset()
                    setDeleting(target)
                  }}
                  onContribute={(goalId, kind) => setContributing({ goalId, kind })}
                />
              ))}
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
            <DemoNotice isDemo={isDemo} />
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
