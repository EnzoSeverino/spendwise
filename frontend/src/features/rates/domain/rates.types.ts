export type RateKind = 'oficial' | 'mep' | 'blue'

export interface RateQuote {
  compra: number
  venta: number
  updated_at: string | null
}

export interface UsdRates {
  oficial: RateQuote | null
  mep: RateQuote | null
  blue: RateQuote | null
  source: string
  cached_at: string
  stale: boolean
}
