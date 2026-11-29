export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'NOT_FOUND'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'SERVICE_UNAVAILABLE'
  | 'ABORTED'
  | 'STREAM_ERROR'

export class NormalizedApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly backendCode?: string
  readonly retryAfterSeconds?: number
  readonly details?: string

  constructor(
    code: ApiErrorCode,
    message: string,
    options?: {
      status?: number
      backendCode?: string
      retryAfterSeconds?: number
      details?: string
    },
  ) {
    super(message)
    this.name = 'NormalizedApiError'
    this.code = code
    this.status = options?.status
    this.backendCode = options?.backendCode
    this.retryAfterSeconds = options?.retryAfterSeconds
    this.details = options?.details
  }
}

function parseErrorPayload(rawText: string): {
  message?: string
  backendCode?: string
  retryAfterSeconds?: number
} {
  if (!rawText) return {}
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>

    // Pattern 1: {"error": {"code": "...", "message": "...", "retry_after_s": ...}}
    if (parsed.error && typeof parsed.error === 'object') {
      const errObj = parsed.error as Record<string, unknown>
      return {
        message: typeof errObj.message === 'string' ? errObj.message : undefined,
        backendCode: typeof errObj.code === 'string' ? errObj.code : undefined,
        retryAfterSeconds:
          typeof errObj.retry_after_s === 'number' ? errObj.retry_after_s : undefined,
      }
    }

    // Pattern 2: FastAPI {"detail": "..."} or {"detail": {"code": "...", "message": "..."}} or validation array
    if (typeof parsed.detail === 'string') {
      return { message: parsed.detail }
    }
    if (parsed.detail && typeof parsed.detail === 'object' && !Array.isArray(parsed.detail)) {
      const detailObj = parsed.detail as Record<string, unknown>
      return {
        message: typeof detailObj.message === 'string' ? detailObj.message : undefined,
        backendCode: typeof detailObj.code === 'string' ? detailObj.code : undefined,
      }
    }
    if (Array.isArray(parsed.detail) && parsed.detail.length > 0) {
      const first = parsed.detail[0] as Record<string, unknown>
      if (typeof first?.msg === 'string') {
        const loc = Array.isArray(first.loc) ? first.loc.join('.') : ''
        return {
          message: loc ? `${loc}: ${first.msg}` : first.msg,
          backendCode: 'VALIDATION_ERROR',
        }
      }
    }
  } catch {
    // Non-JSON response body
  }
  return {}
}

export function createHttpError(
  status: number,
  path: string,
  rawText: string,
  retryAfterHeader?: string | null,
): NormalizedApiError {
  const parsed = parseErrorPayload(rawText)
  const retryAfterFromHeader = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined
  const retryAfterSeconds =
    parsed.retryAfterSeconds ??
    (retryAfterFromHeader && Number.isFinite(retryAfterFromHeader)
      ? retryAfterFromHeader
      : undefined)

  if (status === 401) {
    return new NormalizedApiError(
      'UNAUTHORIZED',
      parsed.message || 'Sign in with Google to continue.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 403) {
    return new NormalizedApiError(
      'FORBIDDEN',
      parsed.message || 'Request origin validation failed.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 404) {
    return new NormalizedApiError(
      'NOT_FOUND',
      parsed.message || `Endpoint or resource not found (${path}).`,
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 413) {
    return new NormalizedApiError(
      'PAYLOAD_TOO_LARGE',
      parsed.message || 'The uploaded PDF exceeds the backend size or page limit.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 415) {
    return new NormalizedApiError(
      'UNSUPPORTED_MEDIA_TYPE',
      parsed.message || 'Please upload a valid PDF file.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 409 || status === 422) {
    return new NormalizedApiError(
      'VALIDATION_ERROR',
      parsed.message || 'The request could not be processed with the provided input.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }
  if (status === 429) {
    return new NormalizedApiError(
      'RATE_LIMITED',
      parsed.message || 'Too many requests. Please wait a moment before trying again.',
      { status, backendCode: parsed.backendCode, retryAfterSeconds, details: rawText },
    )
  }
  if (status === 503) {
    return new NormalizedApiError(
      'SERVICE_UNAVAILABLE',
      parsed.message || 'This backend service is temporarily unavailable.',
      { status, backendCode: parsed.backendCode, details: rawText },
    )
  }

  return new NormalizedApiError(
    'HTTP_ERROR',
    parsed.message || `Request failed with status ${status}`,
    { status, backendCode: parsed.backendCode, details: rawText },
  )
}

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (error instanceof NormalizedApiError) {
    return error
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new NormalizedApiError('ABORTED', 'Request was cancelled.')
  }
  if (error instanceof TypeError) {
    return new NormalizedApiError(
      'NETWORK_ERROR',
      'Unable to reach the SchemeGuide backend server. Verify the backend is running.',
      { details: error.message },
    )
  }
  if (error instanceof Error) {
    return new NormalizedApiError('HTTP_ERROR', error.message)
  }
  return new NormalizedApiError('HTTP_ERROR', 'An unexpected API error occurred.')
}
