import { apiRequest, buildUrl } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { getMockDocumentPage } from '@/api/mock/fixtures'
import type { DocumentPageResponse } from '@/api/schema'
import { IS_MOCK_MODE } from '@/utils/constants'

export async function fetchDocumentPage(
  documentId: string,
  pageNumber: number,
  signal?: AbortSignal,
): Promise<DocumentPageResponse> {
  if (IS_MOCK_MODE) {
    return getMockDocumentPage(documentId, pageNumber)
  }

  return apiRequest<DocumentPageResponse>(
    API_ENDPOINTS.documentPage(documentId, pageNumber),
    { signal },
  )
}

export function getDocumentPdfUrl(documentId: string): string | null {
  if (IS_MOCK_MODE) {
    return null
  }
  return buildUrl(API_ENDPOINTS.documentPdf(documentId))
}
