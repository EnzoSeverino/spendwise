export function formatARS(amount: number | string): string {
  const value = typeof amount === 'string' ? Number(amount) : amount
  const fractionDigits = Number.isInteger(value) ? 0 : 2
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}
