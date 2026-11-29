import { useMutation, useQuery } from '@tanstack/react-query'
import {
  fetchDocumentDetail,
  fetchDocuments,
  searchRetrieval,
} from '@/api/documents/documentsApi'
import type { RetrievalRequest } from '@/api/schema'

export function useSchemesList() {
  return useQuery({
    queryKey: ['documents'],
    queryFn: ({ signal }) => fetchDocuments(signal),
    staleTime: 60_000,
    retry: false,
  })
}

export function useSchemeDetail(sourceId: string | undefined) {
  return useQuery({
    queryKey: ['document-detail', sourceId],
    queryFn: ({ signal }) => fetchDocumentDetail(sourceId ?? '', signal),
    enabled: Boolean(sourceId),
    staleTime: 60_000,
    retry: false,
  })
}

export function useRetrievalSearch() {
  return useMutation({
    mutationFn: (request: RetrievalRequest) => searchRetrieval(request),
  })
}
