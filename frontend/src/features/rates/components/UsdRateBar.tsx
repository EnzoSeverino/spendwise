import { RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useAccounts } from '@/features/accounts/application/useAccounts'
import { formatARS } from '@/shared/lib/format'
import { MASKED_AMOUNT, usePrivacy } from '@/shared/privacy/privacy.context'
import { useUsdRates } from '../application/useUsdRates'
import type { RateKind } from '../domain/rates.types'

const RATE_STORAGE_KEY = 'spendwise_rate_kind'

const RATE_OPTIONS: Array<{ kind: RateKind; label: string }> = [
  { kind: 'oficial', label: 'Oficial' },
  { kind: 'mep', label: 'MEP' },
  { kind: 'blue', label: 'Blue' },
]

function readStoredRateKind(): RateKind {
  try {
    const saved = localStorage.getItem(RATE_STORAGE_KEY)
    if (saved === 'oficial' || saved === 'mep' || saved === 'blue') {
      return saved
    }
  } catch {
    // Ignore storage access failures.
  }
  return 'oficial'
}

export function UsdRateBar() {
  const { hidden } = usePrivacy()
  const accounts = useAccounts()
  const rates = useUsdRates()
  const [rateKind, setRateKind] = useState<RateKind>(readStoredRateKind)

  const handleSelectKind = (next: RateKind) => {
    setRateKind(next)
    try {
      localStorage.setItem(RATE_STORAGE_KEY, next)
    } catch {
      // Ignore storage failures.
    }
  }

  const allAccounts = accounts.data ?? []
  const totalArs = allAccounts
    .filter((acc) => acc.currency !== 'USD')
    .reduce((sum, acc) => sum + acc.current_balance, 0)
  const totalUsd = allAccounts
    .filter((acc) => acc.currency === 'USD')
    .reduce((sum, acc) => sum + acc.current_balance, 0)

  const ratesData = rates.data
  const activeQuote = ratesData?.[rateKind] ?? ratesData?.oficial ?? ratesData?.mep ?? ratesData?.blue ?? null
  const consolidatedArs =
    activeQuote !== null ? totalArs + totalUsd * activeQuote.venta : null
  const consolidatedUsd =
    activeQuote !== null && activeQuote.venta > 0 ? consolidatedArs! / activeQuote.venta : null

  return (
    <section
      aria-label="Cotización USD y patrimonio consolidado"
      className="flex flex-col gap-3 rounded-xl border border-[#C7C4D7]/50 bg-white px-5 py-4 shadow-sm lg:flex-row lg:items-center lg:justify-between"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-[#767586]">
            Patrimonio consolidado
          </span>
          {ratesData?.stale && (
            <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#92400E]">
              Cotización en caché
            </span>
          )}
        </div>

        {consolidatedArs !== null && consolidatedUsd !== null ? (
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-display text-xl font-bold tabular-nums text-[#171B26]">
              {hidden ? `$ ${MASKED_AMOUNT}` : `$ ${formatARS(Math.round(consolidatedArs))}`}
            </span>
            <span className="text-xs font-medium tabular-nums text-[#464554]">
              ≈ {hidden ? `US$ ${MASKED_AMOUNT}` : `US$ ${formatARS(Number(consolidatedUsd.toFixed(2)))}`}
            </span>
            <span className="text-xs text-[#767586]">
              ({hidden ? `$ ${MASKED_AMOUNT}` : `$ ${formatARS(totalArs)}`} +{' '}
              {hidden ? `US$ ${MASKED_AMOUNT}` : `US$ ${formatARS(totalUsd)}`})
            </span>
          </div>
        ) : (
          <div className="mt-1 flex flex-wrap items-baseline gap-2 text-sm text-[#464554]">
            <span className="font-semibold tabular-nums text-[#171B26]">
              {hidden ? `$ ${MASKED_AMOUNT}` : `$ ${formatARS(totalArs)}`}
            </span>
            <span>+</span>
            <span className="font-semibold tabular-nums text-[#006C49]">
              {hidden ? `US$ ${MASKED_AMOUNT}` : `US$ ${formatARS(totalUsd)}`}
            </span>
            {rates.isError && (
              <span className="text-xs text-[#767586]">(Cotización no disponible)</span>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {rates.isLoading && ratesData === undefined ? (
          <div className="flex gap-2 animate-pulse">
            <div className="h-8 w-24 rounded-lg bg-[#EBEDFC]" />
            <div className="h-8 w-24 rounded-lg bg-[#EBEDFC]" />
            <div className="h-8 w-24 rounded-lg bg-[#EBEDFC]" />
          </div>
        ) : ratesData !== undefined ? (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Tipo de cambio USD">
            {RATE_OPTIONS.map(({ kind, label }) => {
              const quote = ratesData[kind]
              if (quote === null) return null
              const active = rateKind === kind
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleSelectKind(kind)}
                  aria-pressed={active}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors ${
                    active
                      ? 'border-[#4648D4] bg-[#E1E0FF]/60 text-[#2F2EBE]'
                      : 'border-[#C7C4D7]/60 bg-[#FAF8FF] text-[#464554] hover:bg-[#F2F3FF]'
                  }`}
                >
                  <span className="font-semibold">{label}</span>{' '}
                  <span className="tabular-nums font-medium">${formatARS(quote.venta)}</span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={() => void rates.refetch()}
              disabled={rates.isFetching}
              title="Actualizar cotización"
              aria-label="Actualizar cotización"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C7C4D7]/60 bg-white text-[#464554] hover:bg-[#F2F3FF] disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                aria-hidden="true"
                className={rates.isFetching ? 'animate-spin' : ''}
              />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void rates.refetch()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7C4D7]/60 bg-white px-3 py-1.5 text-xs font-medium text-[#464554] hover:bg-[#F2F3FF]"
          >
            <RefreshCw size={13} aria-hidden="true" />
            Reintentar cotización
          </button>
        )}
      </div>
    </section>
  )
}
