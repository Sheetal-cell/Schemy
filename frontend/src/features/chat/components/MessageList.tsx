import * as React from 'react'
import { FileCheck2, Lock, Scale } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui'
import type { ChatMessage } from '@/store/chatStore'
import { MessageBubble } from './MessageBubble'
import { SuggestedPrompt } from './SuggestedPrompt'

export interface MessageListProps {
  messages: ChatMessage[]
  isSending: boolean
  onSelectPrompt: (text: string) => void
  onRetry: (assistantMessageId: string) => void
  onFocusComposer: () => void
}

export function MessageList({
  messages,
  isSending,
  onSelectPrompt,
  onRetry,
}: MessageListProps): React.ReactElement {
  const { t } = useTranslation()
  const bottomRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (messages.length > 0 && typeof bottomRef.current?.scrollIntoView === 'function') {
      bottomRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [messages.length])

  const suggestedPrompts = [
    {
      title: t('chat.prompts.eligibleTitle'),
      prompt: t('chat.prompts.eligibleText'),
    },
    {
      title: t('chat.prompts.needsInfoTitle'),
      prompt: t('chat.prompts.needsInfoText'),
    },
    {
      title: t('chat.prompts.qaTitle'),
      prompt: t('chat.prompts.qaText'),
    },
    {
      title: t('chat.prompts.hindiTitle'),
      prompt: t('chat.prompts.hindiText'),
    },
  ]

  if (messages.length === 0) {
    return (
      <div className="space-y-6 sg-animate-fade-up">
        <div className="rounded-2xl border border-border-subtle bg-bg-surface p-5 sm:p-6">
          <Badge tone="accent" className="mb-3 w-fit">
            {t('hero.eyebrow')}
          </Badge>
          <h2 className="text-lg font-semibold text-ink-primary sm:text-xl">
            {t('chat.welcomeTitle')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">
            {t('chat.welcomeSubtitle')}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-subtle pt-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <Scale className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
              {t('hero.trustDeterministic')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileCheck2 className="h-3.5 w-3.5 text-accent-blue" aria-hidden="true" />
              {t('hero.trustCitations')}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-status-eligible" aria-hidden="true" />
              {t('hero.trustPrivacy')}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {t('chat.suggestedHeading')}
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {suggestedPrompts.map((item) => (
              <SuggestedPrompt
                key={item.title}
                title={item.title}
                prompt={item.prompt}
                onSelect={onSelectPrompt}
                disabled={isSending}
              />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          onRetry={onRetry}
          onSlotApply={onSelectPrompt}
          isBusy={isSending}
        />
      ))}
      <div ref={bottomRef} />
    </div>
  )
}
