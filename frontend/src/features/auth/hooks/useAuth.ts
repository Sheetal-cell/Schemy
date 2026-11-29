import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  clearWelcomeSessionFlag,
  fetchAuthSession,
  logoutSession,
} from '@/api/auth/authApi'
import { usePdfStore } from '@/store/pdfStore'
import { playUiSound } from '@/utils/soundFx'

export function useAuthSession() {
  return useQuery({
    queryKey: ['auth-session'],
    queryFn: ({ signal }) => fetchAuthSession(signal),
    retry: false,
    staleTime: 30_000,
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  const resetPdfWorkflow = usePdfStore((s) => s.resetPdfWorkflow)

  return useMutation({
    mutationFn: () => logoutSession(),
    onSuccess: () => {
      playUiSound('reset')
      clearWelcomeSessionFlag()
      resetPdfWorkflow()
      void queryClient.invalidateQueries({ queryKey: ['auth-session'] })
    },
  })
}
