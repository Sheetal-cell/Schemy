import { apiRequest, apiUpload } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import type {
  PdfDraftResponse,
  PdfSessionCreateResponse,
  PdfVerdictResponse,
  PdfVerifyResponse,
} from '@/api/schema'

export async function createPdfSession(
  file: File,
  signal?: AbortSignal,
): Promise<PdfSessionCreateResponse> {
  const formData = new FormData()
  formData.append('file', file)
  return apiUpload<PdfSessionCreateResponse>(API_ENDPOINTS.pdfSessions, formData, {
    signal,
    timeoutMs: 60_000,
  })
}

export async function createPdfDraft(
  sessionId: string,
  question: string,
  signal?: AbortSignal,
): Promise<PdfDraftResponse> {
  return apiRequest<PdfDraftResponse>(API_ENDPOINTS.pdfSessionDraft(sessionId), {
    method: 'POST',
    body: { question },
    signal,
  })
}

export async function createPdfVerdict(
  sessionId: string,
  answers: Record<string, string>,
  signal?: AbortSignal,
): Promise<PdfVerdictResponse> {
  return apiRequest<PdfVerdictResponse>(API_ENDPOINTS.pdfSessionVerdict(sessionId), {
    method: 'POST',
    body: { answers },
    signal,
  })
}

export async function verifyPdfSession(
  sessionId: string,
  signal?: AbortSignal,
): Promise<PdfVerifyResponse> {
  return apiRequest<PdfVerifyResponse>(API_ENDPOINTS.pdfSessionVerify(sessionId), {
    method: 'POST',
    signal,
  })
}

export async function deletePdfSession(sessionId: string): Promise<void> {
  await apiRequest<void>(API_ENDPOINTS.pdfSessionById(sessionId), {
    method: 'DELETE',
  })
}
