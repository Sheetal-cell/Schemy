import { useCallback, useEffect, useRef } from 'react'
import { streamChatMessage } from '@/api/chat/chatApi'
import { evaluateEligibility } from '@/api/eligibility/eligibilityApi'
import { normalizeApiError } from '@/api/errors'
import { deletePdfSession } from '@/api/pdf/pdfWorkflowApi'
import type { ChatTurn } from '@/api/schema'
import { normalizeBackendVerdict } from '@/features/verdict'
import i18n from '@/i18n'
import {
  type ChatMessage,
  normalizeCitations,
  useChatStore,
} from '@/store/chatStore'
import { usePdfStore } from '@/store/pdfStore'
import { useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}

export function useChatStream() {
  const abortRef = useRef<AbortController | null>(null)
  const sessionId = useChatStore((s) => s.sessionId)
  const messages = useChatStore((s) => s.messages)
  const isSending = useChatStore((s) => s.isSending)
  const addMessage = useChatStore((s) => s.addMessage)
  const updateMessage = useChatStore((s) => s.updateMessage)
  const appendMessageDelta = useChatStore((s) => s.appendMessageDelta)
  const setSending = useChatStore((s) => s.setSending)
  const resetConversation = useChatStore((s) => s.resetConversation)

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
      const text = rawText.trim().slice(0, 1000)
      if (!text || useChatStore.getState().isSending) return

      const profile = useProfileStore.getState().profile
      const language = useUiStore.getState().language

      // Build up to 6 recent completed turns matching `ChatRequest.history` (max_length=6)
      const history: ChatTurn[] = useChatStore
        .getState()
        .messages.filter((m) => !m.isStreaming && !m.error && (m.content ?? '').trim().length > 0)
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content ?? '',
        }))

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
            lang_hint: language,
            profile,
            history,
          },
          {
            onMeta: (meta) => {
              updateMessage(assistantId, {
                traceId: meta.trace_id,
                mode: meta.mode,
                lang: meta.lang,
              })
            },
            onSlotRequest: (slotQuestion) => {
              updateMessage(assistantId, { slotQuestion })
            },
            onVerdicts: (rawVerdicts) => {
              updateMessage(assistantId, {
                verdicts: rawVerdicts.map(normalizeBackendVerdict),
              })
            },
            onToken: (delta) => {
              appendMessageDelta(assistantId, delta)
            },
            onCitations: (rawCitations) => {
              updateMessage(assistantId, {
                citations: normalizeCitations(rawCitations),
              })
            },
            onFinal: (finalResponse) => {
              updateMessage(assistantId, {
                content: finalResponse.answer_text ?? '',
                mode: finalResponse.mode,
                lang: finalResponse.lang,
                verdicts: finalResponse.verdicts.map(normalizeBackendVerdict),
                citations: normalizeCitations(finalResponse.citations),
                slotQuestion: finalResponse.slot_question ?? null,
                refusalReason: finalResponse.refusal_reason ?? null,
                disclaimer: finalResponse.disclaimer,
                usage: finalResponse.usage,
                traceId: finalResponse.trace_id,
                isStreaming: false,
              })
            },
          },
          { signal: controller.signal, sessionId },
        )
      } catch (err) {
        const normalized = normalizeApiError(err)
        if (normalized.code === 'ABORTED') {
          updateMessage(assistantId, { isStreaming: false })
        } else {
          updateMessage(assistantId, {
            isStreaming: false,
            error:
              normalized.code === 'NOT_FOUND'
                ? 'Chat API (/api/v1/chat/stream) is not yet registered on the backend server.'
                : normalized.message,
            retryAfterSeconds: normalized.retryAfterSeconds,
          })
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null
        }
        setSending(false)
      }
    },
    [addMessage, appendMessageDelta, sessionId, setSending, updateMessage],
  )

  const evaluateProfile = useCallback(
    async (schemeIds?: string[], schemeLabel?: string) => {
      if (useChatStore.getState().isSending) return

      const profile = useProfileStore.getState().profile
      const language = useUiStore.getState().language
      const requestLabel = schemeLabel
        ? language === 'hi'
          ? `वर्तमान प्रोफ़ाइल से ${schemeLabel} की पात्रता जांचें`
          : `Evaluate eligibility for ${schemeLabel} with my current profile`
        : language === 'hi'
          ? 'मेरी वर्तमान प्रोफ़ाइल की पात्रता जांचें (Rule Engine)'
          : 'Evaluate eligibility with my current profile (Rule Engine)'

      const userMsg: ChatMessage = {
        id: createId('user'),
        role: 'user',
        content: requestLabel,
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
        const res = await evaluateEligibility(
          {
            profile,
            scheme_ids: schemeIds && schemeIds.length > 0 ? schemeIds : null,
          },
          controller.signal,
        )
        const normalizedVerdicts = res.verdicts.map((v) =>
          normalizeBackendVerdict(v as unknown as Record<string, unknown>),
        )
        updateMessage(assistantId, {
          content: i18n.t('verdict.ruleEngineSummary'),
          mode: 'ELIGIBILITY',
          lang: language,
          verdicts: normalizedVerdicts,
          disclaimer:
            language === 'hi'
              ? 'केवल मार्गदर्शन के लिए। आधिकारिक पोर्टल (scholarships.gov.in) पर पुष्टि करें।'
              : 'This is informational. Confirm on the official portal.',
          isStreaming: false,
        })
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
    [addMessage, setSending, updateMessage],
  )

  const retryFromAssistant = useCallback(
    (assistantMessageId: string) => {
      const currentMessages = useChatStore.getState().messages
      const idx = currentMessages.findIndex((m) => m.id === assistantMessageId)
      if (idx <= 0) return
      for (let i = idx - 1; i >= 0; i -= 1) {
        if (currentMessages[i].role === 'user') {
          void sendMessage(currentMessages[i].content)
          return
        }
      }
    },
    [sendMessage],
  )

  const startNewCase = useCallback(async () => {
    cancelActiveStream()
    resetConversation()
    useProfileStore.getState().resetProfile()
    useUiStore.getState().setEvidenceOpen(false)

    const activePdfSession = usePdfStore.getState().session
    usePdfStore.getState().resetPdfWorkflow()
    if (activePdfSession) {
      try {
        await deletePdfSession(activePdfSession.session_id)
      } catch {
        // Session may have already expired on the backend
      }
    }
  }, [cancelActiveStream, resetConversation])

  return {
    messages,
    isSending,
    sendMessage,
    evaluateProfile,
    cancelActiveStream,
    retryFromAssistant,
    startNewCase,
  }
}
