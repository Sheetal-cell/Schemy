import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type { TraceReport } from '@/api/schema'

export async function fetchTraceReport(signal?: AbortSignal): Promise<TraceReport> {
  return apiRequest<TraceReport>(API_ENDPOINTS.tracesReport, { signal })
}
