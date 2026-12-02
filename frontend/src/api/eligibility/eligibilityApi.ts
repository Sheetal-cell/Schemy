import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type {
  EvaluateRequest,
  EvaluateResponse,
  LanguageCode,
  SchemeRuleDetail,
  SchemeSummary,
} from '@/api/schema'

export async function evaluateEligibility(
  request: EvaluateRequest,
  signal?: AbortSignal,
): Promise<EvaluateResponse> {
  return apiRequest<EvaluateResponse>(API_ENDPOINTS.eligibilityEvaluate, {
    method: 'POST',
    body: request,
    signal,
  })
}

export async function fetchSchemes(
  lang: LanguageCode = 'en',
  signal?: AbortSignal,
): Promise<SchemeSummary[]> {
  const query = `?lang=${encodeURIComponent(lang)}`
  return apiRequest<SchemeSummary[]>(`${API_ENDPOINTS.schemes}${query}`, { signal })
}

export async function fetchSchemeById(
  schemeId: string,
  lang: LanguageCode = 'en',
  signal?: AbortSignal,
): Promise<SchemeRuleDetail> {
  const query = `?lang=${encodeURIComponent(lang)}`
  return apiRequest<SchemeRuleDetail>(`${API_ENDPOINTS.schemeById(schemeId)}${query}`, {
    signal,
  })
}
