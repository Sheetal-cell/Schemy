import { API_BASE_URL, DEFAULT_REQUEST_TIMEOUT_MS } from '@/utils/constants'
import { createHttpError, NormalizedApiError, normalizeApiError } from './errors'

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  timeoutMs?: number
}

export function buildUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/+$/, '')
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  return `${base}${normalizedPath}`
}

async function performFetch(
  path: string,
  options: Omit<RequestInit, 'body'> & { body?: BodyInit; timeoutMs?: number },
): Promise<Response> {
  const { timeoutMs = DEFAULT_REQUEST_TIMEOUT_MS, signal, headers, ...rest } = options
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
      credentials: 'include',
      signal: controller.signal,
      headers,
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      throw createHttpError(
        response.status,
        path,
        errorText,
        response.headers.get('Retry-After'),
      )
    }

    return response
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

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, headers, ...rest } = options
  const response = await performFetch(path, {
    ...rest,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const text = await response.text()
  if (!text) {
    return undefined as T
  }
  return JSON.parse(text) as T
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: Omit<RequestOptions, 'body'> = {},
): Promise<T> {
  const { headers, ...rest } = options
  const response = await performFetch(path, {
    ...rest,
    method: options.method ?? 'POST',
    headers: {
      Accept: 'application/json',
      ...headers,
    },
    body: formData,
  })
  return (await response.json()) as T
}
