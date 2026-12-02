import { apiRequest, buildUrl } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type {
  CitationResponse,
  DocumentDetail,
  DocumentSummary,
  RetrievalRequest,
  RetrievalResponse,
} from '@/api/schema'

export async function fetchDocuments(signal?: AbortSignal): Promise<DocumentSummary[]> {
  return apiRequest<DocumentSummary[]>(API_ENDPOINTS.documents, { signal })
}

export async function fetchDocumentDetail(
  sourceId: string,
  signal?: AbortSignal,
): Promise<DocumentDetail> {
  return apiRequest<DocumentDetail>(API_ENDPOINTS.documentById(sourceId), { signal })
}

export function getDocumentPdfUrl(sourceId: string): string {
  return buildUrl(API_ENDPOINTS.documentPdf(sourceId))
}

export async function fetchCitationByChunkId(
  chunkId: string,
  signal?: AbortSignal,
): Promise<CitationResponse> {
  return apiRequest<CitationResponse>(API_ENDPOINTS.citationByChunkId(chunkId), { signal })
}

export async function searchRetrieval(
  request: RetrievalRequest,
  signal?: AbortSignal,
): Promise<RetrievalResponse> {
  return apiRequest<RetrievalResponse>(API_ENDPOINTS.retrievalSearch, {
    method: 'POST',
    body: request,
    signal,
  })
}
