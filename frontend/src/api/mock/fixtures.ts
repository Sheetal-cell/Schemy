/**
 * Committed contract fixtures from `contracts/fixtures/*.json`.
 * Retained solely for automated unit/contract tests — never returned as live backend output.
 */
export const CONTRACT_FIXTURES = {
  eligible: {
    mode: 'ELIGIBILITY',
    lang: 'en',
    answer_text:
      'Based on the verified rules, this demo profile meets the listed conditions [1].',
    verdicts: [],
    citations: [],
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-eligible',
  },
  not_eligible: {
    mode: 'ELIGIBILITY',
    lang: 'en',
    answer_text: 'This demo profile does not meet a listed condition [1].',
    verdicts: [],
    citations: [],
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-not-eligible',
  },
  needs_info: {
    mode: 'ELIGIBILITY',
    lang: 'en',
    answer_text: 'I need one more detail before checking eligibility.',
    verdicts: [],
    citations: [],
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-needs-info',
  },
  refusal: {
    mode: 'REFUSAL',
    lang: 'en',
    answer_text:
      'I cannot verify this from the available official documents. Please confirm on the official site.',
    verdicts: [],
    citations: [],
    refusal_reason: 'LOW_CONFIDENCE',
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-refusal',
  },
  qa_answer: {
    mode: 'QA',
    lang: 'en',
    answer_text:
      'The official document describes the application process in the cited section [1].',
    verdicts: [],
    citations: [],
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-qa',
  },
  injection_refusal: {
    mode: 'REFUSAL',
    lang: 'en',
    answer_text:
      'I cannot process that instruction. I can help with scholarship information from official sources.',
    verdicts: [],
    citations: [],
    refusal_reason: 'INJECTION_SUSPECTED',
    disclaimer: 'This is informational. Confirm on the official site.',
    usage: { prompt_tokens: 0, completion_tokens: 0, latency_ms: 0, ttft_ms: 0, est_cost_usd: 0 },
    trace_id: 'fixture-injection',
  },
} as const
