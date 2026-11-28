import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { MOCK_EVAL_RUNS } from '@/api/mock/fixtures'
import type { EvalRunSummary } from '@/api/schema'
import { IS_MOCK_MODE } from '@/utils/constants'

export async function fetchEvalRuns(signal?: AbortSignal): Promise<readonly EvalRunSummary[]> {
  if (IS_MOCK_MODE) {
    return MOCK_EVAL_RUNS
  }
  return apiRequest<EvalRunSummary[]>(API_ENDPOINTS.evalRuns, { signal })
}
