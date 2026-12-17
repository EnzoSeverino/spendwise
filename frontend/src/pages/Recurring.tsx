import { CalendarClock, Pause, Pencil, Play, Plus, Repeat, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import {
  useCreateRecurringRule,
  useDeleteRecurringRule,
  useMaterializeRecurring,
  useRecurringRules,
  useRunRecurringRule,
  useToggleRecurringRule,
  useUpdateRecurringRule,
  type RecurringRule,
  type RecurringRuleInput,
} from '../api/recurring'
import { useAuth } from '../auth/store'
import { AccountBadge } from '../components/AccountBadge'
import { CategoryIcon } from '../components/CategoryIcon'
import { DemoNotice } from '../components/DemoNotice'
import { Modal } from '../components/Modal'
import { RecurringFormModal } from '../components/RecurringFormModal'
import { errorMessage } from '../lib/errors'
import { currencyPrefix, formatMoney } from '../lib/format'
import { FREQUENCY_LABELS, formatRecurringDate } from '../lib/recurring'
import { MASKED_AMOUNT, usePrivacy } from '../lib/privacy'

type RecurringFilter = 'all' | 'active' | 'paused'

export default function Recurring() {
  const { user } = useAuth()
  const { hidden } = usePrivacy()
  const isDemo = user?.is_demo === true

  const rules = useRecurringRules()
  const createRule = useCreateRecurringRule()
  const updateRule = useUpdateRecurringRule()
  const toggleRule = useToggleRecurringRule()
  const deleteRule = useDeleteRecurringRule()
  const materialize = useMaterializeRecurring()
  const runRule = useRunRecurringRule()

  const [filter, setFilter] = useState<RecurringFilter>('all')
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<RecurringRule | null>(null)
  const [deleting, setDeleting] = useState<RecurringRule | null>(null)
  const [statusNotice, setStatusNotice] = useState<string | null>(null)

  const displayMoney = (value: number, currency: string = 'ARS') =>
    hidden ? `${currencyPrefix(currency)} ${MASKED_AMOUNT}` : formatMoney(value, currency)

  const closeForm = () => {
    setCreating(false)
    setEditing(null)
    createRule.reset()
    updateRule.reset()
  }

  const handleCreate = (input: RecurringRuleInput) => {
    createRule.mutate(input, { onSuccess: closeForm })
  }

  const handleUpdate = (input: RecurringRuleInput) => {
    if (editing === null) return
    updateRule.mutate({ id: editing.id, input }, { onSuccess: closeForm })
  }

  const closeDelete = () => {
    setDeleting(null)
    deleteRule.reset()
  }

  const handleDelete = () => {
    if (deleting === null || isDemo) return
    deleteRule.mutate(deleting.id, { onSuccess: closeDelete })
  }

  const handleMaterialize = () => {
    if (isDemo) return
    setStatusNotice(null)
    materialize.mutate(undefined, {
      onSuccess: (res) => {
        setStatusNotice(
          res.generated > 0
            ? `Se registraron ${res.generated} movimiento${res.generated === 1 ? '' : 's'} pendiente${res.generated === 1 ? '' : 's'}.`
            : 'No había vencimientos pendientes para registrar.',
        )
      },
    })
  }

  const allRules = rules.data ?? []
  const activeRules = allRules.filter((rule) => rule.is_active)
  const pausedCount = allRules.length - activeRules.length
  const totalDue = activeRules.reduce((sum, rule) => sum + rule.due_count, 0)
  const monthlyExpense = activeRules
    .filter((rule) => rule.type === 'expense' && rule.currency !== 'USD')
    .reduce((sum, rule) => sum + rule.monthly_equivalent, 0)
  const monthlyExpenseUsd = activeRules
    .filter((rule) => rule.type === 'expense' && rule.currency === 'USD')
    .reduce((sum, rule) => sum + rule.monthly_equivalent, 0)
  const monthlyIncome = activeRules
    .filter((rule) => rule.type === 'income' && rule.currency !== 'USD')
    .reduce((sum, rule) => sum + rule.monthly_equivalent, 0)
  const monthlyIncomeUsd = activeRules
    .filter((rule) => rule.type === 'income' && rule.currency === 'USD')
    .reduce((sum, rule) => sum + rule.monthly_equivalent, 0)

  const filteredRules = allRules.filter((rule) => {
    if (filter === 'active') return rule.is_active
    if (filter === 'paused') return !rule.is_active
    return true
  })

  return (
    <section>
      <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-[28px] font-semibold tracking-[-0.015em] text-[#171B26] md:text-[36px] md:tracking-[-0.02em]">
            Gastos recurrentes
          </h1>
          <p className="mt-1 text-[15px] text-[#464554]">
            Suscripciones, servicios, alquileres e ingresos fijos en un solo lugar.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            createRule.reset()
            updateRule.reset()
            setCreating(true)
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-3 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-[#6063EE] active:scale-95 md:py-2.5"
        >
          <Plus size={18} aria-hidden="true" />
          Nueva recurrencia
        </button>
      </div>

      {statusNotice !== null && (
        <div
          role="status"
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#6FFBBE]/60 bg-[#6FFBBE]/40 px-3 py-2 text-sm text-[#006C49]"
        >
          <p>{statusNotice}</p>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            aria-label="Cerrar aviso"
            className="rounded-lg p-1 text-[#006C49] hover:bg-[#6FFBBE]/40"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      {(materialize.isError || toggleRule.isError || runRule.isError) && (
        <p
          role="alert"
          className="mt-4 rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
        >
          {errorMessage(materialize.error ?? toggleRule.error ?? runRule.error)}
        </p>
      )}

      {rules.isLoading && (
        <div
          className="mt-6 space-y-3 rounded-2xl border border-[#C7C4D7]/40 bg-white p-6 shadow-sm animate-pulse"
          aria-busy="true"
          aria-label="Cargando recurrencias"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="h-16 rounded-xl bg-[#F2F3FF]" />
          ))}
        </div>
      )}

      {rules.isError && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FFDAD6] bg-[#FFDAD6]/40 px-4 py-3 text-sm text-[#BA1A1A]"
        >
          <span>{errorMessage(rules.error)}</span>
          <button
            type="button"
            onClick={() => void rules.refetch()}
            className="rounded-lg border border-[#BA1A1A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#BA1A1A] hover:bg-[#FFF5F6]"
          >
            Reintentar
          </button>
        </div>
      )}

      {rules.data !== undefined && allRules.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C7C4D7] bg-white px-6 py-12 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E1E0FF]/70 text-[#4648D4]">
            <Repeat size={26} aria-hidden="true" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-[#171B26]">
            Todavía no cargaste gastos o ingresos recurrentes
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#464554]">
            Cargá suscripciones, alquiler o tu sueldo mensual para estimar tus gastos fijos y
            registrarlos con un clic cuando venzan.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#4648D4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#6063EE]"
          >
            <Plus size={16} aria-hidden="true" />
            Crear primera recurrencia
          </button>
        </div>
      )}

      {rules.data !== undefined && allRules.length > 0 && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Gastos fijos / mes
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[#171B26]">
                {monthlyExpense > 0 || monthlyExpenseUsd === 0
                  ? displayMoney(monthlyExpense, 'ARS')
                  : displayMoney(monthlyExpenseUsd, 'USD')}
              </p>
              {monthlyExpense > 0 && monthlyExpenseUsd > 0 && (
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#464554]">
                  + {displayMoney(monthlyExpenseUsd, 'USD')}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Ingresos fijos / mes
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[#006C49]">
                {monthlyIncome > 0 || monthlyIncomeUsd === 0
                  ? displayMoney(monthlyIncome, 'ARS')
                  : displayMoney(monthlyIncomeUsd, 'USD')}
              </p>
              {monthlyIncome > 0 && monthlyIncomeUsd > 0 && (
                <p className="mt-1 text-xs font-semibold tabular-nums text-[#006C49]">
                  + {displayMoney(monthlyIncomeUsd, 'USD')}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-[#C7C4D7]/40 bg-white p-5 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wide text-[#767586]">
                Reglas activas
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold tabular-nums text-[#4648D4]">
                {activeRules.length}{' '}
                <span className="text-xs font-normal text-[#464554]">
                  de {allRules.length}
                </span>
              </p>
            </div>
          </div>

          {totalDue > 0 && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#F4D9A0] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">
              <div className="flex items-center gap-2.5">
                <CalendarClock size={18} aria-hidden="true" className="shrink-0 text-[#B45309]" />
                <span>
                  Tenés <strong>{totalDue}</strong> movimiento{totalDue === 1 ? '' : 's'} recurrente
                  {totalDue === 1 ? '' : 's'} con fecha vencida listos para registrar.
                </span>
              </div>
              <button
                type="button"
                onClick={handleMaterialize}
                disabled={materialize.isPending || isDemo}
                title={isDemo ? 'No disponible en modo demo' : undefined}
                className="rounded-lg bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#92400E] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {materialize.isPending
                  ? 'Registrando…'
                  : `Registrar pendientes (${totalDue})`}
              </button>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Filtrar reglas">
            {(
              [
                { id: 'all', label: `Todas (${allRules.length})` },
                { id: 'active', label: `Activas (${activeRules.length})` },
                { id: 'paused', label: `Pausadas (${pausedCount})` },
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

          {filteredRules.length === 0 ? (
            <p className="mt-6 rounded-xl border border-[#C7C4D7]/40 bg-white px-5 py-8 text-center text-sm text-[#464554]">
              No hay reglas en esta vista.
            </p>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-2">
              {filteredRules.map((rule) => (
                <article
                  key={rule.id}
                  className={`rounded-2xl border bg-white p-5 shadow-sm transition-opacity ${
                    rule.is_active ? 'border-[#C7C4D7]/40' : 'border-[#C7C4D7]/30 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryIcon
                        iconKey={rule.category.icon_key}
                        color={rule.category.color}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate font-display text-base font-semibold text-[#171B26]">
                            {rule.description}
                          </h2>
                          <span className="rounded-full bg-[#EBEDFC] px-2 py-0.5 text-[11px] font-semibold text-[#4648D4]">
                            {FREQUENCY_LABELS[rule.frequency]}
                          </span>
                          {!rule.is_active && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-[#464554]">
                              Pausada
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#464554]">
                          <span>{rule.category.name}</span>
                          <span>•</span>
                          <AccountBadge name={rule.account.name} iconKey={rule.account.icon_key} />
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={`font-display text-lg font-semibold tabular-nums ${
                          !hidden && rule.type === 'income' ? 'text-[#006C49]' : 'text-[#171B26]'
                        }`}
                      >
                        {rule.type === 'income' ? '+' : '-'}
                        {displayMoney(rule.amount, rule.currency)}
                      </p>
                      {rule.frequency !== 'monthly' && (
                        <p className="text-[11px] tabular-nums text-[#767586]">
                          ~{displayMoney(rule.monthly_equivalent, rule.currency)}/mes
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#C7C4D7]/30 pt-3">
                    <div className="text-xs">
                      <span
                        className={
                          rule.due_count > 0
                            ? 'font-semibold text-[#B45309]'
                            : 'text-[#464554]'
                        }
                      >
                        Próximo: {formatRecurringDate(rule.next_run_date)}
                      </span>
                      {rule.due_count > 0 && (
                        <span className="ml-2 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]">
                          {rule.due_count} pendiente{rule.due_count === 1 ? '' : 's'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {rule.is_active && (
                        <button
                          type="button"
                          onClick={() => {
                            if (!isDemo) {
                              setStatusNotice(null)
                              runRule.mutate(rule.id, {
                                onSuccess: () =>
                                  setStatusNotice(
                                    `Se registró "${rule.description}" y se avanzó al próximo período.`,
                                  ),
                              })
                            }
                          }}
                          disabled={runRule.isPending || isDemo}
                          title={isDemo ? 'No disponible en modo demo' : 'Registrar movimiento ahora'}
                          className="rounded-lg border border-[#4648D4]/40 bg-[#E1E0FF]/50 px-2.5 py-1.5 text-xs font-semibold text-[#4648D4] hover:bg-[#E1E0FF] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          Registrar ahora
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!isDemo) toggleRule.mutate(rule.id)
                        }}
                        disabled={toggleRule.isPending || isDemo}
                        aria-label={rule.is_active ? `Pausar ${rule.description}` : `Reanudar ${rule.description}`}
                        title={rule.is_active ? 'Pausar' : 'Reanudar'}
                        className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26] disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {rule.is_active ? <Pause size={15} /> : <Play size={15} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          createRule.reset()
                          updateRule.reset()
                          setEditing(rule)
                        }}
                        aria-label={`Editar ${rule.description}`}
                        className="rounded-lg p-1.5 text-[#464554] hover:bg-[#F2F3FF] hover:text-[#171B26]"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deleteRule.reset()
                          setDeleting(rule)
                        }}
                        aria-label={`Eliminar ${rule.description}`}
                        className="rounded-lg p-1.5 text-[#464554] hover:bg-[#FFDAD6]/50 hover:text-[#BA1A1A]"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {(creating || editing !== null) && (
        <RecurringFormModal
          rule={editing}
          isPending={createRule.isPending || updateRule.isPending}
          isDemo={isDemo}
          error={editing !== null ? updateRule.error : createRule.error}
          onSubmit={editing !== null ? handleUpdate : handleCreate}
          onClose={closeForm}
        />
      )}

      {deleting !== null && (
        <Modal title="Eliminar recurrencia" onClose={closeDelete}>
          <div className="space-y-4">
            <DemoNotice />
            {deleteRule.isError && (
              <p
                role="alert"
                className="rounded-lg border border-[#FFDAD6] bg-[#FFDAD6]/40 px-3 py-2 text-sm text-[#BA1A1A]"
              >
                {errorMessage(deleteRule.error)}
              </p>
            )}
            <p className="text-sm text-[#464554]">
              ¿Seguro que querés eliminar la regla{' '}
              <strong className="text-[#171B26]">{deleting.description}</strong>? Los movimientos ya
              registrados en el historial se conservarán intactos.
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
                disabled={deleteRule.isPending || isDemo}
                className="rounded-lg bg-[#BA1A1A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#93000A] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleteRule.isPending ? 'Eliminando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </section>
  )
}
