import * as React from 'react'
import schemyLogoDark from '@/assets/schemy_logo_dark.svg'
import schemyLogoLight from '@/assets/schemy_logo_light.svg'
import { useTranslation } from 'react-i18next'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

export interface BrandLogoProps {
  size?: 'md' | 'lg'
  showWordmark?: boolean
  className?: string
  iconWrapClassName?: string
  wordmarkClassName?: string
}

export function BrandLogo({
  size = 'lg',
  showWordmark = true,
  className,
  iconWrapClassName,
  wordmarkClassName,
}: BrandLogoProps): React.ReactElement {
  const { t } = useTranslation()
  const themeMode = useUiStore((s) => s.themeMode)
  const logoSrc = resolveThemeMode(themeMode) === 'dark' ? schemyLogoDark : schemyLogoLight

  return (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-xl border border-border-subtle bg-bg-surface/95 shadow-sm transition-transform duration-200',
          size === 'lg' ? 'h-12 w-12 p-1.5' : 'h-11 w-11 p-1.5',
          iconWrapClassName,
        )}
      >
        <img
          src={logoSrc}
          alt={showWordmark ? '' : t('app.name')}
          aria-hidden={showWordmark}
          className="h-full w-full object-contain"
        />
      </span>
      {showWordmark && (
        <span
          className={cn(
            'font-bold tracking-wider text-ink-primary',
            size === 'lg' ? 'text-xl sm:text-2xl' : 'text-xl',
            wordmarkClassName,
          )}
        >
          {t('app.name')}
        </span>
      )}
    </span>
  )
}
