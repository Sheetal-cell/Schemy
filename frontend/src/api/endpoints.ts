/**
 * Actual endpoint paths registered under FastAPI prefix (`/api/v1`).
 */
export const API_ENDPOINTS = {
  health: '/health',

  // Auth (`backend/app/api/routers/auth.py`)
  authGoogleLogin: '/auth/google/login',
  authMe: '/auth/me',
  authLogout: '/auth/logout',

  // Ephemeral PDF Workflow (`backend/app/api/routers/pdf_workflow.py`)
  pdfSessions: '/pdf-sessions',
  pdfSessionDraft: (sessionId: string) => `/pdf-sessions/${encodeURIComponent(sessionId)}/draft`,
  pdfSessionVerdict: (sessionId: string) => `/pdf-sessions/${encodeURIComponent(sessionId)}/verdict`,
  pdfSessionVerify: (sessionId: string) => `/pdf-sessions/${encodeURIComponent(sessionId)}/verify`,
  pdfSessionById: (sessionId: string) => `/pdf-sessions/${encodeURIComponent(sessionId)}`,

  // Documents, Citations & Retrieval (`backend/app/api/routers/{documents,citations,retrieval}.py`)
  documents: '/documents',
  documentById: (sourceId: string) => `/documents/${encodeURIComponent(sourceId)}`,
  documentPdf: (sourceId: string) => `/documents/${encodeURIComponent(sourceId)}/pdf`,
  citationByChunkId: (chunkId: string) => `/citations/${encodeURIComponent(chunkId)}`,
  retrievalSearch: '/retrieval/search',

  // Chat & Traces (`backend/app/routers/{chat,traces}.py`)
  chat: '/chat',
  chatStream: '/chat/stream',
  tracesReport: '/traces/report',
} as const
