export type ApiErrorCode =
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'HTTP_ERROR'
  | 'NOT_FOUND'
  | 'ABORTED'
  | 'STREAM_ERROR'
  | 'BACKEND_NOT_IMPLEMENTED'

export class NormalizedApiError extends Error {
  readonly code: ApiErrorCode
  readonly status?: number
  readonly details?: string

  constructor(code: ApiErrorCode, message: string, status?: number, details?: string) {
    super(message)
    this.name = 'NormalizedApiError'
    this.code = code
    this.status = status
    this.details = details
  }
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
      'Unable to reach the SchemeGuide backend API.',
      undefined,
      error.message,
    )
  }
  if (error instanceof Error) {
    return new NormalizedApiError('HTTP_ERROR', error.message)
  }
  return new NormalizedApiError('HTTP_ERROR', 'An unexpected API error occurred.')
}
