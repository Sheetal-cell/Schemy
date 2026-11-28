/**
 * SchemeGuide API Schema Types
 *
 * NOTE ON CONTRACT STATUS:
 * The committed `contracts/openapi.json` is currently `{}` (empty), and
 * `backend/app/api/routers/` currently implements only `GET /api/v1/health`.
 * When the backend OpenAPI specification is populated, run `npm run gen:api`
 * to regenerate this file directly from `http://127.0.0.1:8000/openapi.json`.
 *
 * Until then, these definitions match:
 * - `backend/app/api/routers/health.py` (HealthResponse)
 * - `backend/app/schemas/profile.py` (UserProfile)
 * - `backend/app/services/rule_engine.py` (VerdictStatus)
 * - `contracts/fixtures/*.json` (ChatResponse, UsageInfo, RefusalReason)
 * - `data/sources.json` (DocumentSourceManifest)
 */

export type LanguageCode = 'en' | 'hi'

/** Matches `backend/app/api/routers/health.py` */
export interface HealthResponse {
  status: string
  db: string
  models_loaded: boolean
  corpus_version: string | null
  mock_mode: boolean
}

/** Matches `backend/app/schemas/profile.py` */
export type ProfileCategory = 'GEN' | 'OBC' | 'SC' | 'ST' | 'EWS'
export type ProfileGender = 'female' | 'male' | 'other'
export type ProfileClassLevel = 'class_10' | 'class_12' | 'ug' | 'pg' | 'diploma'
export type ProfileInstitutionType = 'government' | 'private' | 'aided'

export interface UserProfile {
  annual_family_income_inr: number | null
  category: ProfileCategory | null
  gender: ProfileGender | null
  state_of_domicile: string | null
  class_level: ProfileClassLevel | null
  course_type: string | null
  marks_percent: number | null
  institution_type: ProfileInstitutionType | null
  disability: boolean | null
  age: number | null
}

/** Matches `backend/app/services/rule_engine.py` */
export type VerdictStatus = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_INFO' | 'UNCERTAIN'
export type ConditionResultStatus = 'PASS' | 'FAIL' | 'UNKNOWN'

export type ChatMode = 'ELIGIBILITY' | 'QA' | 'REFUSAL'
export type RefusalReason = 'LOW_CONFIDENCE' | 'INJECTION_SUSPECTED' | 'OUT_OF_SCOPE' | 'UNVERIFIED_RULES'

export interface UsageInfo {
  prompt_tokens: number
  completion_tokens: number
  latency_ms: number
  est_cost_usd: number
}

export interface Citation {
  citation_id: string
  index: number
  document_id: string
  document_title: string
  page_number: number
  quote: string
  source_url: string
  section?: string
  confidence?: number
}

export interface ConditionEvaluation {
  id: string
  field: keyof UserProfile
  label: string
  status: ConditionResultStatus
  expected_description: string
  actual_value: string | null
  source_citation_index?: number
}

export interface VerdictItem {
  scheme_id: string
  scheme_name: string
  authority: string
  status: VerdictStatus
  rules_verified: boolean
  effective_date: string | null
  near_miss_explanation: string | null
  conditions: ConditionEvaluation[]
  required_documents: string[]
  official_url: string
  citation_indices: number[]
}

export interface SlotRequestItem {
  field: keyof UserProfile
  question: string
  reason?: string
  options?: Array<{ value: string; label: string }>
}

/** Matches `contracts/fixtures/*.json` */
export interface ChatResponse {
  mode: ChatMode
  lang: LanguageCode
  answer_text: string
  verdicts: VerdictItem[]
  citations: Citation[]
  refusal_reason?: RefusalReason
  slot_requests?: SlotRequestItem[]
  disclaimer: string
  usage: UsageInfo
  trace_id: string
}

export interface ChatRequest {
  message: string
  lang: LanguageCode
  profile: UserProfile
  conversation_id?: string
}

export type SseEventType =
  | 'meta'
  | 'slot_request'
  | 'verdicts'
  | 'token'
  | 'citations'
  | 'final'
  | 'error'

export interface SseMetaPayload {
  trace_id: string
  mode: ChatMode
  lang: LanguageCode
}

export interface SseTokenPayload {
  delta: string
}

export interface SseErrorPayload {
  message: string
  code?: string
}

export type SourceVerificationStatus =
  | 'current_candidate'
  | 'review_required'
  | 'historical_review_required'
  | 'reference_only'
  | 'verified'

export interface SchemeSummary {
  scheme_id: string
  scheme_name: string
  authority: string
  filename: string
  download_url: string
  source_page: string
  document_year_or_period: string
  verification_status: SourceVerificationStatus
  notes: string
  categories: ProfileCategory[]
  benefit_summary: string | null
  rules_verified: boolean
}

export interface SchemeDetail extends SchemeSummary {
  description: string
  effective_date: string | null
  eligibility_rules: Array<{
    id: string
    field: keyof UserProfile | string
    description: string
    source_page: number | null
  }>
  required_documents: string[]
  document_references: Array<{
    document_id: string
    title: string
    page_count?: number
    source_url: string
  }>
}

export interface DocumentPageResponse {
  document_id: string
  document_title: string
  page_number: number
  total_pages: number | null
  pdf_url: string | null
  page_text: string
  extraction_method: 'embedded_text' | 'ocr' | 'manifest_note'
}

export interface TraceRecord {
  trace_id: string
  created_at: string
  query_preview: string
  mode: ChatMode
  lang: LanguageCode
  model: string
  provider: string
  latency_ms: number
  ttft_ms: number | null
  prompt_tokens: number
  completion_tokens: number
  est_cost_usd: number
  cache_hit: boolean
  refused: boolean
  refusal_reason: RefusalReason | null
  verdict_summary: VerdictStatus[]
  stage_timings_ms: {
    retrieval: number
    rerank: number
    rule_engine: number
    generation: number
  }
  retrieved_chunks: Array<{
    chunk_id: string
    document_id: string
    page_number: number
    score: number
    snippet: string
  }>
}

export interface TraceMetricsSummary {
  is_fixture_demo: boolean
  total_requests: number
  p50_latency_ms: number
  p95_latency_ms: number
  avg_ttft_ms: number
  total_tokens: number
  total_est_cost_usd: number
  refusal_rate: number
  cache_hit_rate: number
  traces: TraceRecord[]
}

export interface EvalRunSummary {
  run_id: string
  created_at: string
  label: string
  is_fixture_demo: boolean
  cases_count: number
  recall_at_5: number | null
  mrr: number | null
  verdict_accuracy: number | null
  extraction_accuracy: number | null
  refusal_recall: number | null
  false_refusal_rate: number | null
  injection_block_rate: number | null
  p50_ms: number | null
  p95_ms: number | null
  injection_tests: Array<{
    id: string
    prompt_preview: string
    expected: 'REFUSAL'
    actual: ChatMode
    passed: boolean
  }>
  failed_cases: Array<{
    case_id: string
    query: string
    expected: string
    actual: string
    reason: string
  }>
  ablation_results: Array<{
    variant: string
    recall_at_5: number | null
    mrr: number | null
    verdict_accuracy: number | null
  }>
}
