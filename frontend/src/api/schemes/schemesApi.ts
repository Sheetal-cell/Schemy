import { apiRequest } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { getMockSchemeDetail, OFFICIAL_SOURCE_SCHEMES } from '@/api/mock/sourcesData'
import type { SchemeDetail, SchemeSummary } from '@/api/schema'
import { IS_MOCK_MODE } from '@/utils/constants'

export async function fetchSchemes(signal?: AbortSignal): Promise<{
  items: readonly SchemeSummary[]
  isMock: boolean
}> {
  if (IS_MOCK_MODE) {
    return { items: OFFICIAL_SOURCE_SCHEMES, isMock: true }
  }
  const items = await apiRequest<SchemeSummary[]>(API_ENDPOINTS.schemes, { signal })
  return { items, isMock: false }
}

export async function fetchSchemeDetail(
  schemeId: string,
  signal?: AbortSignal,
): Promise<{
  detail: SchemeDetail | null
  isMock: boolean
}> {
  if (IS_MOCK_MODE) {
    return { detail: getMockSchemeDetail(schemeId), isMock: true }
  }
  const detail = await apiRequest<SchemeDetail>(API_ENDPOINTS.schemeById(schemeId), { signal })
  return { detail, isMock: false }
}
