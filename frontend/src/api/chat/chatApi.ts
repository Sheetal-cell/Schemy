import { apiRequest, buildUrl } from '@/api/client'
import { API_ENDPOINTS } from '@/api/endpoints'
import { NormalizedApiError, normalizeApiError } from '@/api/errors'
import { buildDeterministicMockResponse } from '@/api/mock/fixtures'
import type {
  ChatRequest,
  ChatResponse,
  Citation,
  SlotRequestItem,
  SseErrorPayload,
  SseEventType,
  SseMetaPayload,
  SseTokenPayload,
  VerdictItem,
} from '@/api/schema'
import { IS_MOCK_MODE } from '@/utils/constants'

export interface ChatStreamCallbacks {
  onMeta?: (payload: SseMetaPayload) => void
  onSlotRequest?: (slots: SlotRequestItem[]) => void
  onVerdicts?: (verdicts: VerdictItem[]) => void
  onToken?: (delta: string) => void
  onCitations?: (citations: Citation[]) => void
  onFinal?: (response: ChatResponse) => void
  onError?: (error: NormalizedApiError) => void
}

/** Standard non-streaming POST /chat request. */
export async function sendChatMessage(
  request: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  if (IS_MOCK_MODE) {
    await delay(280, signal)
    return buildDeterministicMockResponse(request)
  }

  return apiRequest<ChatResponse>(API_ENDPOINTS.chat, {
    method: 'POST',
    body: request,
    signal,
  })
}

/**
 * POST SSE streaming via `fetch` + `ReadableStream` (never `EventSource`).
 * Supports events: `meta`, `slot_request`, `verdicts`, `token`, `citations`, `final`, `error`.
 * Automatically retries once via `POST /chat` if SSE transport fails (not on user abort).
 */
export async function streamChatMessage(
  request: ChatRequest,
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  if (IS_MOCK_MODE) {
    return streamMockFixture(request, callbacks, signal)
  }

  try {
    return await executeSseFetch(request, callbacks, signal)
  } catch (err) {
    const normalized = normalizeApiError(err)
    if (normalized.code === 'ABORTED') {
      throw normalized
    }

    // Retry once through standard POST /chat if SSE fails
    const fallbackResponse = await sendChatMessage(request, signal)
    callbacks.onMeta?.({
      trace_id: fallbackResponse.trace_id,
      mode: fallbackResponse.mode,
      lang: fallbackResponse.lang,
    })
    if (fallbackResponse.slot_requests?.length) {
      callbacks.onSlotRequest?.(fallbackResponse.slot_requests)
    }
    if (fallbackResponse.verdicts.length) {
      callbacks.onVerdicts?.(fallbackResponse.verdicts)
    }
    if (fallbackResponse.citations.length) {
      callbacks.onCitations?.(fallbackResponse.citations)
    }
    callbacks.onToken?.(fallbackResponse.answer_text)
    callbacks.onFinal?.(fallbackResponse)
    return fallbackResponse
  }
}

async function executeSseFetch(
  request: ChatRequest,
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await fetch(buildUrl(API_ENDPOINTS.chatStream), {
    method: 'POST',
    signal,
    headers: {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  })

  if (!response.ok || !response.body) {
    throw new NormalizedApiError(
      'STREAM_ERROR',
      `Streaming request failed with status ${response.status}`,
      response.status,
    )
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let finalResponse: ChatResponse | null = null

  const dispatchEvent = (eventType: SseEventType, rawData: string) => {
    if (!rawData) return
    const parsed = JSON.parse(rawData) as unknown

    switch (eventType) {
      case 'meta':
        callbacks.onMeta?.(parsed as SseMetaPayload)
        break
      case 'slot_request':
        callbacks.onSlotRequest?.(parsed as SlotRequestItem[])
        break
      case 'verdicts':
        callbacks.onVerdicts?.(parsed as VerdictItem[])
        break
      case 'token': {
        const tokenData = parsed as SseTokenPayload | string
        const delta = typeof tokenData === 'string' ? tokenData : tokenData.delta
        callbacks.onToken?.(delta)
        break
      }
      case 'citations':
        callbacks.onCitations?.(parsed as Citation[])
        break
      case 'final':
        finalResponse = parsed as ChatResponse
        callbacks.onFinal?.(finalResponse)
        break
      case 'error': {
        const errPayload = parsed as SseErrorPayload
        const streamErr = new NormalizedApiError(
          'STREAM_ERROR',
          errPayload.message || 'Streaming error returned from server.',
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

async function streamMockFixture(
  request: ChatRequest,
  callbacks: ChatStreamCallbacks,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = buildDeterministicMockResponse(request)
  await delay(120, signal)

  callbacks.onMeta?.({
    trace_id: response.trace_id,
    mode: response.mode,
    lang: response.lang,
  })

  if (response.slot_requests?.length) {
    await delay(90, signal)
    callbacks.onSlotRequest?.(response.slot_requests)
  }

  if (response.verdicts.length) {
    await delay(110, signal)
    callbacks.onVerdicts?.(response.verdicts)
  }

  const words = response.answer_text.split(' ')
  for (let i = 0; i < words.length; i += 3) {
    const chunk = (i === 0 ? '' : ' ') + words.slice(i, i + 3).join(' ')
    await delay(38, signal)
    callbacks.onToken?.(chunk)
  }

  if (response.citations.length) {
    await delay(70, signal)
    callbacks.onCitations?.(response.citations)
  }

  callbacks.onFinal?.(response)
  return response
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'))
      return
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      window.clearTimeout(timer)
      reject(new DOMException('Aborted', 'AbortError'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}
