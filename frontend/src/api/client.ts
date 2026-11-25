import { API_BASE_URL, DEFAULT_REQUEST_TIMEOUT_MS } from '@/utils/constants'
import { NormalizedApiError, normalizeApiError } from './errors'

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  timeoutMs?: number
}

function buildUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalizedPath}`
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, headers, signal, ...rest } = options
  const controller = new AbortController()

  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timeoutId = window.setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const response = await fetch(buildUrl(path), {
      ...rest,
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      if (response.status === 404) {
        throw new NormalizedApiError(
          'NOT_FOUND',
          `Endpoint or resource not found (${path}).`,
          404,
          errorText,
        )
      }
      throw new NormalizedApiError(
        'HTTP_ERROR',
        `Request failed with status ${response.status}`,
        response.status,
        errorText,
      )
    }

    return (await response.json()) as T
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError' && !signal?.aborted) {
      throw new NormalizedApiError('TIMEOUT', 'The backend request timed out.')
    }
    throw normalizeApiError(err)
  } finally {
    window.clearTimeout(timeoutId)
    signal?.removeEventListener('abort', onExternalAbort)
  }
}

export { buildUrl }
