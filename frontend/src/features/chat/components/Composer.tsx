import * as React from 'react'
import { Languages, Send, Square } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { VoiceInputButton } from '@/components/shared/VoiceInputButton'
import { Button } from '@/components/ui'
import { useUiStore } from '@/store/uiStore'
import { detectInputLanguage } from '@/utils/validators'
import { playUiSound } from '@/utils/soundFx'

export interface ComposerProps {
  onSend: (text: string) => void
  onStop: () => void
  isSending: boolean
  textareaRef?: React.RefObject<HTMLTextAreaElement>
}

export function Composer({
  onSend,
  onStop,
  isSending,
  textareaRef,
}: ComposerProps): React.ReactElement {
  const { t } = useTranslation()
  const [draft, setDraft] = React.useState('')
  const [dismissedMismatchFor, setDismissedMismatchFor] = React.useState<'en' | 'hi' | null>(null)
  const [voiceError, setVoiceError] = React.useState<string | null>(null)
  const language = useUiStore((s) => s.language)
  const setLanguage = useUiStore((s) => s.setLanguage)

  const detectedLanguage = React.useMemo(() => detectInputLanguage(draft), [draft])
  const showLanguageSuggestion =
    detectedLanguage !== null &&
    detectedLanguage !== language &&
    dismissedMismatchFor !== detectedLanguage

  const submit = () => {
    const trimmed = draft.trim()
    if (!trimmed || isSending) return
    playUiSound('send')
    onSend(trimmed)
    setDraft('')
    setDismissedMismatchFor(null)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  const detectedLabel = detectedLanguage === 'hi' ? 'हिन्दी (Hindi)' : 'English'

  return (
    <div className="space-y-2.5">
      {showLanguageSuggestion && detectedLanguage && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent-primary/30 bg-accent-soft px-3.5 py-2 text-xs text-ink-primary sg-animate-fade-in"
        >
          <div className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <span>{t('chat.languageMismatch', { detected: detectedLabel })}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setLanguage(detectedLanguage)
                setDismissedMismatchFor(null)
              }}
            >
              {t('chat.switchTo', { language: detectedLabel })}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setDismissedMismatchFor(detectedLanguage)}
            >
              {t('chat.dismiss')}
            </Button>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border-strong sg-glass-surface p-2.5 shadow-md transition-all duration-200 focus-within:border-accent-primary focus-within:shadow-glow">
        <textarea
          ref={textareaRef}
          rows={2}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={t('chat.composerPlaceholder')}
          aria-label={t('chat.composerPlaceholder')}
          className="max-h-40 min-h-[52px] w-full resize-y bg-transparent px-2 py-1 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
        />

        <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-border-subtle pt-2">
          <div className="min-w-0 flex-1">
            {voiceError && (
              <p role="alert" className="truncate text-xs text-status-ineligible">
                {voiceError}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <VoiceInputButton
              disabled={isSending}
              onTranscript={(spoken) => setDraft(spoken)}
              onErrorChange={setVoiceError}
            />
            {isSending ? (
              <Button variant="danger" size="sm" onClick={onStop}>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t('chat.stop')}</span>
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={submit} disabled={!draft.trim()}>
                <Send className="h-3.5 w-3.5" />
                <span>{t('chat.send')}</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
