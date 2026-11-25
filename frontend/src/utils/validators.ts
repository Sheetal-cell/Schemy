import type { SupportedLanguage } from './constants'

const DEVANAGARI_REGEX = /[\u0900-\u097F]/

/**
 * Detect whether user text appears predominantly Hindi (Devanagari) or English (Latin).
 * Returns null if neutral (e.g., numbers/punctuation only).
 */
export function detectInputLanguage(text: string): SupportedLanguage | null {
  const trimmed = text.trim()
  if (!trimmed) return null

  let devanagariCount = 0
  let latinCount = 0

  for (const ch of trimmed) {
    if (DEVANAGARI_REGEX.test(ch)) {
      devanagariCount += 1
    } else if (/[a-zA-Z]/.test(ch)) {
      latinCount += 1
    }
  }

  if (devanagariCount >= 2 && devanagariCount >= latinCount * 0.4) {
    return 'hi'
  }
  if (latinCount >= 3 && devanagariCount === 0) {
    return 'en'
  }
  return null
}

/** Clamp numeric profile fields to backend Pydantic bounds (backend/app/schemas/profile.py). */
export function parseBoundedNumber(
  raw: string,
  min: number,
  max: number,
  allowFloat = false,
): number | null {
  if (raw.trim() === '') return null
  const parsed = allowFloat ? Number.parseFloat(raw) : Number.parseInt(raw, 10)
  if (Number.isNaN(parsed) || !Number.isFinite(parsed)) return null
  return Math.min(max, Math.max(min, parsed))
}
