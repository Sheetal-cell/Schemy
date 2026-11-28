import { useCallback, useEffect, useRef } from 'react'
import { streamChatMessage } from '@/api/chat/chatApi'
import { normalizeApiError } from '@/api/errors'
import { type ChatMessage, useChatStore } from '@/store/chatStore'
import { useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function useChatStream() {
  const abortRef = useRef<AbortController | null>(null)
  const conversationId = useChatStore((s) => s.conversationId)
  const messages = useChatStore((s) => s.messages)
  const isSending = useChatStore((s) => s.isSending)
  const addMessage = useChatStore((s) => s.addMessage)
  const updateMessage = useChatStore((s) => s.updateMessage)
  const appendMessageDelta = useChatStore((s) => s.appendMessageDelta)
  const setSending = useChatStore((s) => s.setSending)

  const cancelActiveStream = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    setSending(false)
  }, [setSending])

  // Cancel any in-flight SSE stream on unmount / route navigation
  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort()
        abortRef.current = null
      }
    }
  }, [])

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim()
      if (!text || useChatStore.getState().isSending) return

      const profile = useProfileStore.getState().profile
      const language = useUiStore.getState().language

      const userMsg: ChatMessage = {
        id: createId('user'),
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
        lang: language,
      }

      const assistantId = createId('assistant')
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        content: '',
        createdAt: new Date().toISOString(),
        lang: language,
        isStreaming: true,
      }

      addMessage(userMsg)
      addMessage(assistantPlaceholder)
      setSending(true)

      const controller = new AbortController()
      abortRef.current = controller

      try {
        await streamChatMessage(
          {
            message: text,
            lang: language,
            profile,
            conversation_id: conversationId,
          },
          {
            onMeta: (meta) => {
              updateMessage(assistantId, {
                traceId: meta.trace_id,
                mode: meta.mode,
                lang: meta.lang,
              })
            },
            onSlotRequest: (slotRequests) => {
              updateMessage(assistantId, { slotRequests })
            },
            onVerdicts: (verdicts) => {
              updateMessage(assistantId, { verdicts })
            },
            onToken: (delta) => {
              appendMessageDelta(assistantId, delta)
            },
            onCitations: (citations) => {
              updateMessage(assistantId, { citations })
            },
            onFinal: (finalResponse) => {
              updateMessage(assistantId, {
                content: finalResponse.answer_text,
                mode: finalResponse.mode,
                lang: finalResponse.lang,
                verdicts: finalResponse.verdicts,
                citations: finalResponse.citations,
                slotRequests: finalResponse.slot_requests,
                refusalReason: finalResponse.refusal_reason,
                disclaimer: finalResponse.disclaimer,
                usage: finalResponse.usage,
                traceId: finalResponse.trace_id,
                isStreaming: false,
              })
            },
          },
          controller.signal,
        )
      } catch (err) {
        const normalized = normalizeApiError(err)
        if (normalized.code === 'ABORTED') {
          updateMessage(assistantId, { isStreaming: false })
        } else {
          updateMessage(assistantId, {
            isStreaming: false,
            error: normalized.message,
          })
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
        setSending(false)
      }
    },
    [addMessage, appendMessageDelta, conversationId, setSending, updateMessage],
  )

  const retryFromAssistant = useCallback(
    (assistantMessageId: string) => {
      const idx = messages.findIndex((m) => m.id === assistantMessageId)
      if (idx <= 0) return
      for (let i = idx - 1; i >= 0; i -= 1) {
        if (messages[i].role === 'user') {
          void sendMessage(messages[i].content)
          return
        }
      }
    },
    [messages, sendMessage],
  )

  return {
    messages,
    isSending,
    sendMessage,
    cancelActiveStream,
    retryFromAssistant,
  }
}
