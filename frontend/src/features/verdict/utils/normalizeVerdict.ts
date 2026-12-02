import type {
  BackendConditionResult,
  BackendSchemeVerdict,
  ConditionResultStatus,
  VerdictStatus,
} from '@/api/schema'

const VALID_VERDICTS = new Set<VerdictStatus>([
  'ELIGIBLE',
  'NOT_ELIGIBLE',
  'NEEDS_INFO',
  'UNCERTAIN',
])

const VALID_CONDITION_STATUSES = new Set<ConditionResultStatus>(['PASS', 'FAIL', 'UNKNOWN'])

function normalizeConditionStatus(raw: unknown): ConditionResultStatus {
  if (typeof raw === 'string') {
    const upper = raw.toUpperCase()
    if (VALID_CONDITION_STATUSES.has(upper as ConditionResultStatus)) {
      return upper as ConditionResultStatus
    }
    if (upper === 'MET') return 'PASS'
    if (upper === 'NOT_MET' || upper === 'UNMET') return 'FAIL'
  }
  return 'UNKNOWN'
}

function normalizeVerdictStatus(raw: unknown): VerdictStatus {
  if (typeof raw === 'string') {
    const upper = raw.toUpperCase()
    if (VALID_VERDICTS.has(upper as VerdictStatus)) {
      return upper as VerdictStatus
    }
  }
  return 'UNCERTAIN'
}

/**
 * Safely normalizes backend verdict payloads from either:
 * - `SchemeVerdict` (`backend/app/schemas/eligibility.py`)
 * - `ChatOrchestrator` `FakeRuleEngine` (`status` + `conditions[].result`)
 * Never computes or overrides eligibility on the client.
 */
export function normalizeBackendVerdict(raw: Record<string, unknown>): BackendSchemeVerdict {
  const rawConditions = Array.isArray(raw.conditions) ? raw.conditions : []
  const conditions: BackendConditionResult[] = rawConditions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      condition_id:
        typeof item.condition_id === 'string'
          ? item.condition_id
          : typeof item.source_chunk_id === 'string'
            ? item.source_chunk_id
            : `condition_${idx + 1}`,
      label:
        typeof item.label === 'string'
          ? item.label
          : typeof item.condition_id === 'string'
            ? item.condition_id
            : '',
      status: normalizeConditionStatus(item.status ?? item.result),
      user_value:
        item.user_value !== undefined
          ? (item.user_value as BackendConditionResult['user_value'])
          : undefined,
      required: typeof item.required === 'string' ? item.required : '',
      margin: typeof item.margin === 'number' ? item.margin : null,
      citation_id: typeof item.citation_id === 'string' ? item.citation_id : null,
      source_chunk_id: typeof item.source_chunk_id === 'string' ? item.source_chunk_id : null,
    }))

  const schemeId = typeof raw.scheme_id === 'string' ? raw.scheme_id : 'unknown-scheme'

  return {
    scheme_id: schemeId,
    scheme_name:
      typeof raw.scheme_name === 'string' && raw.scheme_name.trim()
        ? raw.scheme_name
        : schemeId,
    authority: typeof raw.authority === 'string' ? raw.authority : '',
    verdict: normalizeVerdictStatus(raw.verdict ?? raw.status),
    conditions,
    missing_slots: Array.isArray(raw.missing_slots)
      ? raw.missing_slots.filter((s): s is string => typeof s === 'string')
      : [],
    required_documents: Array.isArray(raw.required_documents)
      ? raw.required_documents.filter((s): s is string => typeof s === 'string')
      : [],
    near_miss: typeof raw.near_miss === 'string' ? raw.near_miss : null,
    rules_verified: typeof raw.rules_verified === 'boolean' ? raw.rules_verified : true,
    rules_effective_from:
      typeof raw.rules_effective_from === 'string' ? raw.rules_effective_from : null,
    may_be_outdated: typeof raw.may_be_outdated === 'boolean' ? raw.may_be_outdated : false,
    official_url: typeof raw.official_url === 'string' ? raw.official_url : '',
  }
}
