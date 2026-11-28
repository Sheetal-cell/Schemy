import { useQuery } from '@tanstack/react-query'
import { fetchTraceDetail, fetchTraceSummary } from '@/api/traces/tracesApi'

export function useTraceSummary() {
  return useQuery({
    queryKey: ['traces'],
    queryFn: ({ signal }) => fetchTraceSummary(signal),
    staleTime: 30_000,
    retry: false,
  })
}

export function useTraceDetail(traceId: string | undefined) {
  return useQuery({
    queryKey: ['trace-detail', traceId],
    queryFn: ({ signal }) => fetchTraceDetail(traceId ?? '', signal),
    enabled: Boolean(traceId),
    staleTime: 30_000,
    retry: false,
  })
}
