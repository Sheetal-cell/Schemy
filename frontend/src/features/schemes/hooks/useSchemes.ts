import { useMutation, useQuery } from '@tanstack/react-query'
import {
  fetchDocumentDetail,
  fetchDocuments,
  searchRetrieval,
} from '@/api/documents/documentsApi'
import {
  evaluateEligibility,
  fetchSchemeById,
  fetchSchemes,
} from '@/api/eligibility/eligibilityApi'
import type { EvaluateRequest, LanguageCode, RetrievalRequest } from '@/api/schema'

export function useSchemesList() {
  return useQuery({
    queryKey: ['documents'],
    queryFn: ({ signal }) => fetchDocuments(signal),
    staleTime: 60_000,
    retry: false,
  })
}

export function useSchemesCatalog(lang: LanguageCode = 'en') {
  return useQuery({
    queryKey: ['schemes-catalog', lang],
    queryFn: ({ signal }) => fetchSchemes(lang, signal),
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

export function useSchemeRulesDetail(schemeId: string | undefined, lang: LanguageCode = 'en') {
  return useQuery({
    queryKey: ['scheme-rules-detail', schemeId, lang],
    queryFn: ({ signal }) => fetchSchemeById(schemeId ?? '', lang, signal),
    enabled: Boolean(schemeId),
    staleTime: 60_000,
    retry: false,
  })
}

export function useRetrievalSearch() {
  return useMutation({
    mutationFn: (request: RetrievalRequest) => searchRetrieval(request),
  })
}

export function useEvaluateEligibility() {
  return useMutation({
    mutationFn: (request: EvaluateRequest) => evaluateEligibility(request),
  })
}
