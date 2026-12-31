/**
 * SchemeGuide API Schema Types
 *
 * Strictly aligned with the backend Pydantic schemas and routers:
 * - `backend/app/api/routers/health.py`
 * - `backend/app/api/routers/auth.py`
 * - `backend/app/api/routers/pdf_workflow.py` & `app/schemas/pdf_workflow.py`
 * - `backend/app/api/routers/documents.py` & `app/schemas/documents.py`
 * - `backend/app/api/routers/citations.py` & `app/schemas/documents.py`
 * - `backend/app/api/routers/retrieval.py` & `app/schemas/retrieval.py`
 * - `backend/app/schemas/profile.py` (14 fields)
 * - `backend/app/schemas/eligibility.py`, `backend/app/schemas/schemes.py` & `app/api/routers/eligibility.py`
 * - `backend/app/schemas/chat.py` & `app/routers/chat.py`
 * - `backend/app/schemas/trace.py` & `app/routers/traces.py`
 */

export type LanguageCode = 'en' | 'hi'

/** `backend/app/api/routers/health.py` */
export interface HealthResponse {
  status: string
  db: string
  models_loaded: boolean
  corpus_version: string | null
  mock_mode: boolean
}

/** `backend/app/schemas/profile.py` (14 fields) */
export type ProfileCategory = 'GEN' | 'OBC' | 'EBC' | 'DNT' | 'SC' | 'ST' | 'EWS'
export type ProfileGender = 'female' | 'male' | 'other'
export type ProfileClassLevel = 'class_10' | 'class_12' | 'ug' | 'pg' | 'diploma'
export type ProfileInstitutionType = 'government' | 'private' | 'aided'
export type ProfileStudyMode = 'regular' | 'distance' | 'correspondence'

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
  class_12_above_80th_percentile: boolean | null
  study_mode: ProfileStudyMode | null
  institution_recognized: boolean | null
  availing_other_scholarship: boolean | null
}

/** `backend/app/schemas/eligibility.py` */
export type VerdictStatus = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'NEEDS_INFO' | 'UNCERTAIN'
export type ConditionResultStatus = 'PASS' | 'FAIL' | 'UNKNOWN'

export interface BackendConditionResult {
  condition_id: string
  label: string
  status: ConditionResultStatus
  user_value?: number | string | boolean | null
  required: string
  margin?: number | null
  citation_id?: string | null
  source_chunk_id?: string | null
}

export interface BackendSchemeVerdict {
  scheme_id: string
  scheme_name: string
  authority: string
  verdict: VerdictStatus
  conditions: BackendConditionResult[]
  missing_slots: string[]
  required_documents: string[]
  near_miss?: string | null
  rules_verified: boolean
  rules_effective_from?: string | null
  may_be_outdated?: boolean
  official_url: string
}

/** `backend/app/schemas/schemes.py` */
export interface EvaluateRequest {
  profile: UserProfile
  scheme_ids?: string[] | null
}

export interface EvaluateResponse {
  verdicts: BackendSchemeVerdict[]
}

export interface SchemeSummary {
  scheme_id: string
  name: string
  authority: string
  level: 'central' | 'state' | 'institution'
  benefit_summary: string
  rules_verified: boolean
  official_url: string
  source_status: string
  may_be_outdated: boolean
  rules_effective_from: string | null
}

export interface RuleView {
  condition_id: string
  label: string
  field: string
  op: string
  value: string
  source_chunk_id: string | null
}

export interface SchemeRuleDetail extends SchemeSummary {
  rules: RuleView[]
  required_documents: string[]
  source_doc_id: string
}

/** `backend/app/schemas/chat.py` & `app/services/chat_orchestrator.py` */
export type ChatMode = 'ELIGIBILITY' | 'QA' | 'REFUSAL'
export type RefusalReason = 'LOW_CONFIDENCE' | 'OUT_OF_SCOPE' | 'INJECTION_SUSPECTED'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface ChatRequest {
  message: string
  lang_hint: LanguageCode
  profile: UserProfile
  history: ChatTurn[]
}

export interface UsageStats {
  prompt_tokens: number
  completion_tokens: number
  latency_ms: number
  ttft_ms: number
  est_cost_usd: number
}

export interface ChatCitationItem {
  citation_id: string
  source_chunk_id?: string
  title?: string
  scheme_name?: string
  authority?: string
  page?: number
  page_number?: number
  url?: string
  source_url?: string
  text?: string
  quote?: string
  source_id?: string
  pdf_url?: string
}

export interface SlotQuestionPayload {
  slot?: keyof UserProfile | string
  field?: keyof UserProfile | string
  question: string
  input_type?: 'number' | 'select' | 'boolean' | 'text'
  reason?: string
  options?: Array<string | { value: string; label: string }>
}

export interface ChatFinal {
  trace_id: string
  mode: ChatMode
  lang: LanguageCode
  answer_text: string
  verdicts: Array<Record<string, unknown>>
  citations: ChatCitationItem[]
  slot_question?: SlotQuestionPayload | null
  refusal_reason?: RefusalReason | null
  disclaimer: string
  usage: UsageStats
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

/** `backend/app/schemas/documents.py` */
export interface DocumentSummary {
  source_id: string
  scheme_name: string
  authority: string
  filename: string
  source_url: string | null
  source_page_url: string | null
  document_year_or_period: string | null
  review_status: string
  chunk_count: number
  page_count: number
  first_page: number | null
  last_page: number | null
  pdf_available: boolean
}

export interface DocumentDetail extends DocumentSummary {
  download_url: string | null
  notes: string | null
}

export interface CitationResponse {
  chunk_id: string
  source_id: string
  scheme_name: string
  authority: string
  filename: string
  page_number: number
  section_title: string | null
  section_path: string[]
  review_status: string
  document_year_or_period: string | null
  source_url: string | null
  source_page_url: string | null
  pdf_url: string
  page_reference: string
  text: string
}

/** `backend/app/schemas/retrieval.py` */
export interface RetrievalRequest {
  query: string
  top_k?: number
  candidate_k?: number
}

export interface RetrievedChunk {
  chunk_id: string
  source_id: string
  scheme_name: string
  authority: string
  source_url: string | null
  source_page_url: string | null
  document_year_or_period: string | null
  review_status: string
  filename: string
  page_number: number
  chunk_index: number
  section_index: number
  section_title: string | null
  section_path: string[]
  extraction_method: string
  text: string
  lexical_rank: number | null
  lexical_score: number | null
  semantic_rank: number | null
  semantic_score: number | null
  rrf_score: number
  rerank_rank: number | null
  rerank_score: number | null
}

export type RetrievalMethod = 'bm25+pgvector+rrf+rerank' | 'bm25+pgvector+rrf' | string

export interface RetrievalResponse {
  query: string
  results: RetrievedChunk[]
  retrieval_method: RetrievalMethod
}

/** `backend/app/api/routers/auth.py` */
export interface AuthUser {
  user_id: string
  email: string
  name: string | null
  picture: string | null
}

export interface AuthSessionResponse {
  authenticated: boolean
  login_available: boolean
  user: AuthUser | null
}

/** `backend/app/api/routers/pdf_workflow.py` & `app/services/pdf_workflow.py` */
export interface PdfSecurityWarning {
  code: string
  message: string
  pages: number[]
}

export interface PdfSecurityScan {
  warnings: PdfSecurityWarning[]
  active_content_rejected: boolean
  instruction_pages: number[]
  hidden_text_pages: number[]
}

export interface PdfSessionCreateResponse {
  session_id: string
  filename: string
  page_count: number
  expires_after_seconds: number
  max_file_size_bytes: number
  max_pages: number
  max_extracted_text_chars: number
  security_scan: PdfSecurityScan
}

export interface PdfDraftClaim {
  claim_id: string
  text: string
  citation: {
    page: number
    quote: string
  }
}

export interface PdfMissingQuestion {
  id: string
  question: string
}

export interface PdfDraftResponse {
  stage: 'questions'
  question: string
  draft_claims: PdfDraftClaim[]
  missing_questions: PdfMissingQuestion[]
  security_warnings: PdfSecurityWarning[]
}

export interface PdfVerdictResponse {
  status: 'DRAFT'
  outcome: 'INDETERMINATE' | string
  summary: string
  question: string
  document_claims: PdfDraftClaim[]
  user_provided_information: Array<{
    question_id: string
    question: string
    answer: string
  }>
  assumptions: string[]
  missing_information: Array<{
    question_id: string
    question: string
  }>
}

export interface PdfVerifyClaimResult {
  claim_id: string
  claim: string
  citation_page: number
  quoted_text: string
  status: 'Verified' | 'Unsupported'
  reason: string
}

export interface PdfVerifyResponse {
  status: 'Verified' | 'Partially Verified' | 'Unsupported'
  verified_claims: number
  total_claims: number
  claims: PdfVerifyClaimResult[]
  user_provided_information: Array<{
    question_id: string
    answer: string
    status: string
  }>
  verified_by: string
}

/** `backend/app/schemas/trace.py` */
export type SpanName = 'guard' | 'router' | 'retrieve' | 'rerank' | 'llm' | 'engine' | 'verify'

export interface StageMetric {
  stage: SpanName
  p50_latency_ms: number
  p95_latency_ms: number
  count: number
}

export interface TraceReport {
  stage_metrics: StageMetric[]
  prompt_tokens: number
  completion_tokens: number
  est_cost_usd: number
}
