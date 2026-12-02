import * as React from 'react'
import { AlertCircle, Check, Copy, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { CitationChip } from '@/features/evidence'
import { RefusalNotice, UsageBadge, VerdictCard } from '@/features/verdict'
import type { ChatMessage } from '@/store/chatStore'
import { cn } from '@/utils/cn'
import { SlotPrompt } from './SlotPrompt'

export interface MessageBubbleProps {
  message: ChatMessage
  onRetry?: (assistantMessageId: string) => void
  onSlotApply?: (summaryText: string) => void
  isBusy?: boolean
}

export function MessageBubble({
  message,
  onRetry,
  onSlotApply,
  isBusy = false,
}: MessageBubbleProps): React.ReactElement {
  const { t } = useTranslation()
  const [copied, setCopied] = React.useState(false)

  const isUser = message.role === 'user'

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  if (isUser) {
    return (
      <div className="flex justify-end sg-animate-fade-up">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-accent-primary px-4 py-2.5 text-sm leading-relaxed text-white shadow-xs sm:max-w-[75%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </div>
    )
  }

  return (
    <article className="flex flex-col gap-3 sg-animate-fade-up">
      <div className="rounded-2xl rounded-bl-sm border border-border-subtle bg-bg-surface p-4 shadow-xs sm:p-5">
        {/* Streaming indicator */}
        {message.isStreaming && !message.content && (
          <div className="flex items-center gap-2 text-xs text-ink-muted" role="status">
            <span className="flex gap-1" aria-hidden="true">
              <span className="h-1.5 w-1.5 rounded-full bg-accent-primary sg-typing-dot" />
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent-primary sg-typing-dot"
                style={{ animationDelay: '0.2s' }}
              />
              <span
                className="h-1.5 w-1.5 rounded-full bg-accent-primary sg-typing-dot"
                style={{ animationDelay: '0.4s' }}
              />
            </span>
            <span>{t('chat.streaming')}</span>
          </div>
        )}

        {/* Answer text */}
        {message.content && (
          <div className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-primary">
            {message.content}
            {message.isStreaming && (
              <span
                aria-hidden="true"
                className="ml-1 inline-block h-4 w-1.5 animate-pulse rounded-xs bg-accent-primary align-middle"
              />
            )}
          </div>
        )}

        {/* Refusal notice */}
        {message.mode === 'REFUSAL' && (
          <div className="mt-3">
            <RefusalNotice reason={message.refusalReason ?? undefined} />
          </div>
        )}

        {/* Interactive slot prompt (one at a time from backend) */}
        {message.slotQuestion && onSlotApply && (
          <div className="mt-3">
            <SlotPrompt
              slot={message.slotQuestion}
              onApplyAndRecheck={onSlotApply}
              disabled={isBusy}
            />
          </div>
        )}

        {/* Verdicts */}
        {message.verdicts && message.verdicts.length > 0 && (
          <div className="mt-4 space-y-3">
            {message.verdicts.map((verdict, idx) => (
              <VerdictCard
                key={`${verdict.scheme_id}-${verdict.verdict}-${idx}`}
                verdict={verdict}
                citations={message.citations}
              />
            ))}
          </div>
        )}

        {/* Standalone citations when no verdicts rendered */}
        {message.citations &&
          message.citations.length > 0 &&
          (!message.verdicts || message.verdicts.length === 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
              {message.citations.map((citation) => (
                <CitationChip key={citation.citation_id} citation={citation} />
              ))}
            </div>
          )}

        {/* Error banner */}
        {message.error && (
          <div
            role="alert"
            className="mt-3 flex flex-col gap-2 rounded-lg border border-status-ineligibleBorder bg-status-ineligibleBg p-3 text-xs text-status-ineligible sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-0.5">
                <p className="font-semibold">{t('chat.errorTitle')}</p>
                <p>{message.error}</p>
                {message.retryAfterSeconds !== undefined && (
                  <p className="font-medium">
                    {t('chat.retryAfterNotice', { seconds: message.retryAfterSeconds })}
                  </p>
                )}
              </div>
            </div>
            {onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onRetry(message.id)}
                disabled={isBusy}
                className="shrink-0"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>{t('chat.retry')}</span>
              </Button>
            )}
          </div>
        )}

        {/* Footer bar: disclaimer, usage, copy, retry */}
        {!message.isStreaming && (message.content || message.error) && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <UsageBadge usage={message.usage} traceId={message.traceId} />
              {message.disclaimer && (
                <span className="text-[11px] text-ink-muted">
                  {t('chat.disclaimerPrefix')}: {message.disclaimer}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {message.content && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className={cn('h-7 px-2 text-xs', copied && 'text-status-eligible')}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? t('chat.copied') : t('chat.copy')}</span>
                </Button>
              )}
              {onRetry && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onRetry(message.id)}
                  disabled={isBusy}
                  className="h-7 px-2 text-xs"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>{t('chat.retry')}</span>
                </Button>
              )}
            </div>
          </div>
        )}
      </div>
    </article>
  )
}
