import { create } from 'zustand'
import type {
  ChatMode,
  Citation,
  LanguageCode,
  RefusalReason,
  SlotRequestItem,
  UsageInfo,
  VerdictItem,
} from '@/api/schema'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  lang?: LanguageCode
  mode?: ChatMode
  verdicts?: VerdictItem[]
  citations?: Citation[]
  slotRequests?: SlotRequestItem[]
  refusalReason?: RefusalReason
  disclaimer?: string
  usage?: UsageInfo
  traceId?: string
  isStreaming?: boolean
  error?: string
}

interface ChatStoreState {
  conversationId: string
  messages: ChatMessage[]
  isSending: boolean
  activeCitation: Citation | null
  addMessage: (message: ChatMessage) => void
  updateMessage: (id: string, patch: Partial<ChatMessage>) => void
  appendMessageDelta: (id: string, delta: string) => void
  setSending: (sending: boolean) => void
  setActiveCitation: (citation: Citation | null) => void
  resetConversation: () => void
}

function createConversationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `conv-${Date.now()}`
}

export const useChatStore = create<ChatStoreState>((set) => ({
  conversationId: createConversationId(),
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
      conversationId: createConversationId(),
      messages: [],
      isSending: false,
      activeCitation: null,
    }),
}))
