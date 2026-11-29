import { create } from 'zustand'
import type {
  BackendSchemeVerdict,
  ChatCitationItem,
  ChatMode,
  LanguageCode,
  RefusalReason,
  SlotQuestionPayload,
  UsageStats,
} from '@/api/schema'

export interface NormalizedCitation {
  citation_id: string
  index: number
  source_chunk_id?: string
  source_id?: string
  title: string
  scheme_name?: string
  authority?: string
  page_number: number
  url?: string
  source_url?: string
  pdf_url?: string
  text?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  lang?: LanguageCode
  mode?: ChatMode
  verdicts?: BackendSchemeVerdict[]
  citations?: NormalizedCitation[]
  slotQuestion?: SlotQuestionPayload | null
  refusalReason?: RefusalReason | null
  disclaimer?: string
  usage?: UsageStats
  traceId?: string
  isStreaming?: boolean
  error?: string
  retryAfterSeconds?: number
}

export function normalizeCitations(raw: ChatCitationItem[]): NormalizedCitation[] {
  return raw.map((item, idx) => {
    const id = item.citation_id || `c${idx + 1}`
    const numMatch = /\d+/.exec(id)
    const parsedIndex = numMatch ? Number.parseInt(numMatch[0], 10) : idx + 1
    return {
      citation_id: id,
      index: Number.isFinite(parsedIndex) ? parsedIndex : idx + 1,
      source_chunk_id: item.source_chunk_id,
      source_id: item.source_id,
      title: item.title || item.scheme_name || item.source_chunk_id || `Citation ${idx + 1}`,
      scheme_name: item.scheme_name,
      authority: item.authority,
      page_number: item.page_number ?? item.page ?? 1,
      url: item.url || item.source_url,
      source_url: item.source_url || item.url,
      pdf_url: item.pdf_url,
      text: item.text || item.quote,
    }
  })
}

interface ChatStoreState {
  sessionId: string
  messages: ChatMessage[]
  isSending: boolean
  activeCitation: NormalizedCitation | null
  addMessage: (message: ChatMessage) => void
  updateMessage: (id: string, patch: Partial<ChatMessage>) => void
  appendMessageDelta: (id: string, delta: string) => void
  setSending: (sending: boolean) => void
  setActiveCitation: (citation: NormalizedCitation | null) => void
  resetConversation: () => void
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `sg-${Date.now()}`
}

export const useChatStore = create<ChatStoreState>((set) => ({
  sessionId: createSessionId(),
  messages: [],
  isSending: false,
  activeCitation: null,
  addMessage: (message) =>
    set((state) => ({
      messages: [...state.messages, message],
    })),
  updateMessage: (id, patch) =>
    set((state) => ({
      messages: state.messages.map((msg) => (msg.id === id ? { ...msg, ...patch } : msg)),
    })),
  appendMessageDelta: (id, delta) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === id ? { ...msg, content: msg.content + delta } : msg,
      ),
    })),
  setSending: (isSending) => set({ isSending }),
  setActiveCitation: (activeCitation) => set({ activeCitation }),
  resetConversation: () =>
    set({
      sessionId: createSessionId(),
      messages: [],
      isSending: false,
      activeCitation: null,
    }),
}))
