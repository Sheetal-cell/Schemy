import { useQuery } from '@tanstack/react-query'
import { fetchEvalRuns } from '@/api/evaluation/evaluationApi'

export function useEvalRuns() {
  return useQuery({
    queryKey: ['eval-runs'],
    queryFn: ({ signal }) => fetchEvalRuns(signal),
    staleTime: 60_000,
    retry: false,
  })
}
