import { useQuery } from '@tanstack/react-query'
import { fetchSchemeDetail, fetchSchemes } from '@/api/schemes/schemesApi'

export function useSchemesList() {
  return useQuery({
    queryKey: ['schemes'],
    queryFn: ({ signal }) => fetchSchemes(signal),
    staleTime: 60_000,
    retry: false,
  })
}

export function useSchemeDetail(schemeId: string | undefined) {
  return useQuery({
    queryKey: ['scheme-detail', schemeId],
    queryFn: ({ signal }) => fetchSchemeDetail(schemeId ?? '', signal),
    enabled: Boolean(schemeId),
    staleTime: 60_000,
    retry: false,
  })
}
