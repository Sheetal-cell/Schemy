import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { MOCK_TRACE_SUMMARY } from '@/api/mock/fixtures'
import type { TraceMetricsSummary, TraceRecord } from '@/api/schema'
import { IS_MOCK_MODE } from '@/utils/constants'

export async function fetchTraceSummary(signal?: AbortSignal): Promise<TraceMetricsSummary> {
  if (IS_MOCK_MODE) {
    return MOCK_TRACE_SUMMARY
  }
  return apiRequest<TraceMetricsSummary>(API_ENDPOINTS.traces, { signal })
}

export async function fetchTraceDetail(
  traceId: string,
  signal?: AbortSignal,
): Promise<{ trace: TraceRecord | null; isFixtureDemo: boolean }> {
  if (IS_MOCK_MODE) {
    const trace = MOCK_TRACE_SUMMARY.traces.find((item) => item.trace_id === traceId) ?? null
    return { trace, isFixtureDemo: true }
  }
  const trace = await apiRequest<TraceRecord>(API_ENDPOINTS.traceById(traceId), { signal })
  return { trace, isFixtureDemo: false }
}
