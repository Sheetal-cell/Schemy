import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type { HealthResponse } from '@/api/schema'

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>(API_ENDPOINTS.health, { signal, timeoutMs: 4000 })
}
