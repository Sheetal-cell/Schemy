import * as React from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

export interface SoundToggleProps {
  compact?: boolean
}

export function SoundToggle({ compact = false }: SoundToggleProps): React.ReactElement {
  const { t } = useTranslation()
  const soundEnabled = useUiStore((s) => s.soundEnabled)
  const toggleSound = useUiStore((s) => s.toggleSound)

  const label = soundEnabled ? t('sound.on') : t('sound.off')

  const handleClick = () => {
    const nextEnabled = !soundEnabled
    toggleSound()
    if (nextEnabled) {
      playUiSound('toggle', true)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={`${t('sound.toggle')}: ${label}`}
      aria-pressed={soundEnabled}
      title={`${t('sound.toggle')} (${label})`}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-subtle px-2.5 text-xs font-medium transition-all duration-200 hover:border-border-strong hover:text-ink-primary',
        soundEnabled ? 'text-accent-primary' : 'text-ink-muted',
        compact && 'w-8 justify-center px-0',
      )}
    >
      {soundEnabled ? (
        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      {!compact && <span>{label}</span>}
    </button>
  )
}
