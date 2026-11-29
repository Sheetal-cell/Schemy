import { useQuery } from '@tanstack/react-query'
import { fetchTraceReport } from '@/api/traces/tracesApi'

export function useTraceReport() {
  return useQuery({
    queryKey: ['trace-report'],
    queryFn: ({ signal }) => fetchTraceReport(signal),
    staleTime: 15_000,
    retry: false,
  })
}
