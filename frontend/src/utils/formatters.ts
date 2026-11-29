/** Format INR currency values cleanly using the Indian numbering system. */
export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '—'
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

/** Format latency milliseconds into readable ms or s. */
export function formatLatency(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || Number.isNaN(ms)) {
    return '—'
  }
  if (ms < 1000) {
    return `${Math.round(ms)} ms`
  }
  return `${(ms / 1000).toFixed(2)} s`
}

/** Format USD cost values for LLM usage badges and trace metrics. */
export function formatUsd(cost: number | null | undefined): string {
  if (cost === null || cost === undefined || Number.isNaN(cost)) {
    return '$0.0000'
  }
  if (cost === 0) {
    return '$0.00'
  }
  return `$${cost.toFixed(4)}`
}

/** Format a fractional rate [0..1] as a percentage string. */
export function formatPercent(ratio: number | null | undefined, digits = 1): string {
  if (ratio === null || ratio === undefined || Number.isNaN(ratio)) {
    return '—'
  }
  return `${(ratio * 100).toFixed(digits)}%`
}

/** Format ISO date or timestamp into a short localized label. */
export function formatTimestamp(iso: string | null | undefined, locale = 'en-IN'): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
