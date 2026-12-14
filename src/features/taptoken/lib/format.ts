export function formatPrice(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Unknown'
  if (value === 0) return '$0'
  if (value >= 1) return `$${value.toLocaleString('en-US', { maximumFractionDigits: 4 })}`
  if (value >= 0.01) return `$${value.toFixed(4)}`
  return `$${value.toPrecision(3)}`
}

export function formatUsd(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Unknown'
  return `$${value.toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

export function formatPct(value: number | null, signed = false): string {
  if (value === null || !Number.isFinite(value)) return 'Unknown'
  const sign = signed && value > 0 ? '+' : ''
  return `${sign}${value.toFixed(2)}%`
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-6)}` : address
}
