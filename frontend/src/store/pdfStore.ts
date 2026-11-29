import { create } from 'zustand'
import type {
  PdfDraftResponse,
  PdfSessionCreateResponse,
  PdfVerdictResponse,
  PdfVerifyResponse,
} from '@/api/schema'

interface PdfWorkflowStoreState {
  session: PdfSessionCreateResponse | null
  draft: PdfDraftResponse | null
  verdict: PdfVerdictResponse | null
  verification: PdfVerifyResponse | null
  setSession: (session: PdfSessionCreateResponse | null) => void
  setDraft: (draft: PdfDraftResponse | null) => void
  setVerdict: (verdict: PdfVerdictResponse | null) => void
  setVerification: (verification: PdfVerifyResponse | null) => void
  resetPdfWorkflow: () => void
}

export const usePdfStore = create<PdfWorkflowStoreState>((set) => ({
  session: null,
  draft: null,
  verdict: null,
  verification: null,
  setSession: (session) => set({ session }),
  setDraft: (draft) => set({ draft }),
  setVerdict: (verdict) => set({ verdict }),
  setVerification: (verification) => set({ verification }),
  resetPdfWorkflow: () =>
    set({
      session: null,
      draft: null,
      verdict: null,
      verification: null,
    }),
}))
