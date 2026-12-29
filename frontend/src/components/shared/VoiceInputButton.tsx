import * as React from 'react'
import { Mic, MicOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { useVoiceInput, type VoiceErrorCode } from '@/hooks/useVoiceInput'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

export interface VoiceInputButtonProps {
  onTranscript: (text: string) => void
  onFinalTranscript?: (text: string) => void
  onErrorChange?: (message: string | null) => void
  disabled?: boolean
  ariaLabel?: string
  className?: string
}

function getVoiceErrorMessage(
  code: VoiceErrorCode,
  t: (key: string) => string,
): string {
  if (code === 'not-allowed') return t('voice.permissionDenied')
  if (code === 'no-speech') return t('voice.noSpeech')
  return t('voice.errorGeneric')
}

export function VoiceInputButton({
  onTranscript,
  onFinalTranscript,
  onErrorChange,
  disabled = false,
  ariaLabel,
  className,
}: VoiceInputButtonProps): React.ReactElement {
  const { t } = useTranslation()
  const { isSupported, isListening, errorCode, toggleListening } = useVoiceInput({
    onTranscript,
    onFinalTranscript,
  })

  const label = !isSupported
    ? t('voice.unsupported')
    : isListening
      ? t('voice.stop')
      : ariaLabel || t('voice.start')

  const errorText = errorCode ? getVoiceErrorMessage(errorCode, t) : null

  React.useEffect(() => {
    onErrorChange?.(errorText)
  }, [errorText, onErrorChange])

  return (
    <Button
      type="button"
      variant={isListening ? 'primary' : 'outline'}
      size="icon"
      disabled={disabled || !isSupported}
      aria-pressed={isListening}
      aria-label={label}
      title={errorText || label}
      onClick={() => {
        playUiSound('toggle')
        toggleListening()
      }}
      className={cn(
        'relative shrink-0',
        isListening && 'ring-2 ring-accent-primary/40 shadow-glow',
        errorText && !isListening && 'border-status-ineligibleBorder text-status-ineligible',
        className,
      )}
    >
      {isSupported ? (
        <Mic className={cn('h-4 w-4', isListening && 'animate-pulse')} aria-hidden="true" />
      ) : (
        <MicOff className="h-4 w-4" aria-hidden="true" />
      )}
      {isListening && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-status-ineligible animate-ping"
        />
      )}
    </Button>
  )
}
