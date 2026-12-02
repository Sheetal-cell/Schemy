import * as React from 'react'
import { Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import type { SupportedLanguage } from '@/utils/constants'
import { playUiSound } from '@/utils/soundFx'

export interface LanguageSelectorProps {
  compact?: boolean
}

export function LanguageSelector({ compact = false }: LanguageSelectorProps): React.ReactElement {
  const { t } = useTranslation()
  const language = useUiStore((s) => s.language)
  const setLanguage = useUiStore((s) => s.setLanguage)

  const handleSelect = (lang: SupportedLanguage) => {
    if (lang !== language) {
      playUiSound('lang')
      setLanguage(lang)
    }
  }

  return (
    <div
      className="inline-flex items-center rounded-lg border border-border-subtle bg-bg-subtle p-0.5"
      role="group"
      aria-label={t('nav.language')}
    >
      {!compact && (
        <span className="hidden items-center pl-2 pr-1 text-ink-muted sm:inline-flex">
          <Languages className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      )}
      <button
        type="button"
        onClick={() => handleSelect('en')}
        aria-pressed={language === 'en'}
        className={cn(
          'rounded-md px-2 py-1 text-xs font-medium transition-colors',
          language === 'en'
            ? 'bg-bg-surface text-ink-primary shadow-xs'
            : 'text-ink-secondary hover:text-ink-primary',
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => handleSelect('hi')}
        aria-pressed={language === 'hi'}
        className={cn(
          'rounded-md px-2 py-1 text-xs font-medium transition-colors',
          language === 'hi'
            ? 'bg-bg-surface text-ink-primary shadow-xs'
            : 'text-ink-secondary hover:text-ink-primary',
        )}
      >
        हिन्दी
      </button>
    </div>
  )
}
