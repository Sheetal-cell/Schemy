/**
 * Endpoint constants aligned with backend FastAPI prefix (`/api/v1`).
 * Note: Currently only `/health` is registered on `backend/app/main.py`.
 */
export const API_ENDPOINTS = {
  health: '/health',
  chat: '/chat',
  chatStream: '/chat/stream',
  schemes: '/schemes',
  schemeById: (schemeId: string) => `/schemes/${encodeURIComponent(schemeId)}`,
  documentPage: (documentId: string, pageNumber: number) =>
    `/documents/${encodeURIComponent(documentId)}/pages/${pageNumber}`,
  documentPdf: (documentId: string) => `/documents/${encodeURIComponent(documentId)}/pdf`,
  traces: '/traces',
  traceById: (traceId: string) => `/traces/${encodeURIComponent(traceId)}`,
  evalRuns: '/eval/runs',
} as const
