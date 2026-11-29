import { apiRequest, buildUrl } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { createHttpError, NormalizedApiError, normalizeApiError } from '@/api/errors'
import type {
  ChatCitationItem,
  ChatFinal,
  ChatRequest,
  SlotQuestionPayload,
  SseErrorPayload,
  SseEventType,
  SseMetaPayload,
  SseTokenPayload,
} from '@/api/schema'

export interface ChatStreamCallbacks {
  onMeta?: (payload: SseMetaPayload) => void
  onSlotRequest?: (slot: SlotQuestionPayload) => void
  onVerdicts?: (verdicts: Array<Record<string, unknown>>) => void
  onToken?: (delta: string) => void
  onCitations?: (citations: ChatCitationItem[]) => void
  onFinal?: (response: ChatFinal) => void
  onError?: (error: NormalizedApiError) => void
}

function buildChatHeaders(sessionId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (sessionId) {
    headers['X-Session-Id'] = sessionId
  }
  return headers
}

/** Standard non-streaming POST /api/v1/chat request. */
export async function sendChatMessage(
  request: ChatRequest,
  options?: { signal?: AbortSignal; sessionId?: string },
): Promise<ChatFinal> {
  return apiRequest<ChatFinal>(API_ENDPOINTS.chat, {
    method: 'POST',
    body: request,
    headers: options?.sessionId ? { 'X-Session-Id': options.sessionId } : undefined,
    signal: options?.signal,
  })
}

/**
 * POST SSE streaming via `fetch` + `ReadableStream` (`POST /api/v1/chat/stream`).
 * Handles backend events: `meta`, `slot_request`, `verdicts`, `token`, `citations`, `final`, `error`.
 * Falls back once to `POST /api/v1/chat` only on stream transport errors (never on 429/404/422/abort).
 */
export async function streamChatMessage(
  request: ChatRequest,
  callbacks: ChatStreamCallbacks,
  options?: { signal?: AbortSignal; sessionId?: string },
): Promise<ChatFinal> {
  try {
    return await executeSseFetch(request, callbacks, options)
  } catch (err) {
    const normalized = normalizeApiError(err)
    if (
      normalized.code === 'ABORTED' ||
      normalized.code === 'RATE_LIMITED' ||
      normalized.code === 'NOT_FOUND' ||
      normalized.code === 'VALIDATION_ERROR' ||
      normalized.code === 'SERVICE_UNAVAILABLE'
    ) {
      throw normalized
    }

    // Retry once via POST /chat if SSE stream failed due to stream transport issue
    const fallbackResponse = await sendChatMessage(request, options)
    callbacks.onMeta?.({
      trace_id: fallbackResponse.trace_id,
      mode: fallbackResponse.mode,
      lang: fallbackResponse.lang,
    })
    if (fallbackResponse.slot_question) {
      callbacks.onSlotRequest?.(fallbackResponse.slot_question)
    }
    if (fallbackResponse.verdicts.length > 0) {
      callbacks.onVerdicts?.(fallbackResponse.verdicts)
    }
    if (fallbackResponse.citations.length > 0) {
      callbacks.onCitations?.(fallbackResponse.citations)
    }
    if (fallbackResponse.answer_text) {
      callbacks.onToken?.(fallbackResponse.answer_text)
    }
    callbacks.onFinal?.(fallbackResponse)
    return fallbackResponse
  }
}

async function executeSseFetch(
  request: ChatRequest,
  callbacks: ChatStreamCallbacks,
  options?: { signal?: AbortSignal; sessionId?: string },
): Promise<ChatFinal> {
  const response = await fetch(buildUrl(API_ENDPOINTS.chatStream), {
    method: 'POST',
    credentials: 'include',
    signal: options?.signal,
    headers: {
      Accept: 'text/event-stream',
      ...buildChatHeaders(options?.sessionId),
    },
    body: JSON.stringify(request),
  })

  if (!response.ok) {
    const rawText = await response.text().catch(() => '')
    throw createHttpError(
      response.status,
      API_ENDPOINTS.chatStream,
      rawText,
      response.headers.get('Retry-After'),
    )
  }

  if (!response.body) {
    throw new NormalizedApiError('STREAM_ERROR', 'Streaming response body was empty.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let finalResponse: ChatFinal | null = null

  const dispatchEvent = (eventType: SseEventType, rawData: string) => {
    if (!rawData) return
    const parsed = JSON.parse(rawData) as unknown

    switch (eventType) {
      case 'meta':
        callbacks.onMeta?.(parsed as SseMetaPayload)
        break
      case 'slot_request':
        callbacks.onSlotRequest?.(parsed as SlotQuestionPayload)
        break
      case 'verdicts': {
        const payload = parsed as { verdicts?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>
        const list = Array.isArray(payload) ? payload : payload.verdicts ?? []
        callbacks.onVerdicts?.(list)
        break
      }
      case 'token': {
        const tokenData = parsed as SseTokenPayload | string
        const delta = typeof tokenData === 'string' ? tokenData : tokenData.delta
        callbacks.onToken?.(delta)
        break
      }
      case 'citations': {
        const payload = parsed as { citations?: ChatCitationItem[] } | ChatCitationItem[]
        const list = Array.isArray(payload) ? payload : payload.citations ?? []
        callbacks.onCitations?.(list)
        break
      }
      case 'final':
        finalResponse = parsed as ChatFinal
        callbacks.onFinal?.(finalResponse)
        break
      case 'error': {
        const errPayload = parsed as SseErrorPayload
        const streamErr = new NormalizedApiError(
          errPayload.code === 'LLM_UNAVAILABLE' ? 'SERVICE_UNAVAILABLE' : 'STREAM_ERROR',
          errPayload.message || 'Streaming error returned from server.',
          { backendCode: errPayload.code },
        )
        callbacks.onError?.(streamErr)
        throw streamErr
      }
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''

      for (const block of blocks) {
        const lines = block.split(/\r?\n/)
        let eventName: SseEventType = 'token'
        const dataLines: string[] = []

        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim() as SseEventType
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart())
          }
        }

        if (dataLines.length > 0) {
          dispatchEvent(eventName, dataLines.join('\n'))
        }
      }
    }
  } finally {
    reader.releaseLock()
  }

  if (!finalResponse) {
    throw new NormalizedApiError('STREAM_ERROR', 'Stream ended without a final response payload.')
  }

  return finalResponse
}
