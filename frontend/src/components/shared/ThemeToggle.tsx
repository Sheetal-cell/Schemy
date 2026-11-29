import * as React from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { resolveThemeMode, applyThemeToDom, useUiStore, type ThemeMode } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

export interface ThemeToggleProps {
  compact?: boolean
}

const MODES: Array<{ value: ThemeMode; Icon: React.ComponentType<{ className?: string }> }> = [
  { value: 'light', Icon: Sun },
  { value: 'dark', Icon: Moon },
  { value: 'system', Icon: Monitor },
]

export function ThemeToggle({ compact = false }: ThemeToggleProps): React.ReactElement {
  const { t } = useTranslation()
  const themeMode = useUiStore((s) => s.themeMode)
  const setThemeMode = useUiStore((s) => s.setThemeMode)

  const handleSelect = (nextMode: ThemeMode, event: React.MouseEvent<HTMLButtonElement>) => {
    if (nextMode === themeMode) return
    const nextResolved = resolveThemeMode(nextMode)
    playUiSound(nextResolved === 'dark' ? 'themeDark' : 'themeLight')

    const rect = event.currentTarget.getBoundingClientRect()
    const x = rect.left + rect.width / 2
    const y = rect.top + rect.height / 2
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    )

    const root = document.documentElement
    root.style.setProperty('--vt-x', `${x}px`)
    root.style.setProperty('--vt-y', `${y}px`)
    root.style.setProperty('--vt-r', `${maxRadius}px`)

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const docWithVt = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> }
    }

    if (!prefersReducedMotion && typeof docWithVt.startViewTransition === 'function') {
      docWithVt.startViewTransition(() => {
        setThemeMode(nextMode)
        applyThemeToDom(nextMode)
      })
    } else {
      setThemeMode(nextMode)
    }
  }

  return (
    <div
      role="group"
      aria-label={t('theme.label')}
      className="inline-flex items-center rounded-lg border border-border-subtle bg-bg-subtle p-0.5 shadow-xs"
    >
      {MODES.map(({ value, Icon }) => {
        const active = themeMode === value
        const label = t(`theme.${value}`)
        return (
          <button
            key={value}
            type="button"
            onClick={(e) => handleSelect(value, e)}
            aria-label={label}
            aria-pressed={active}
            title={label}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-all duration-200',
              active
                ? 'bg-bg-surface text-accent-primary shadow-xs'
                : 'text-ink-muted hover:text-ink-primary',
              compact && 'px-1.5',
            )}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            {!compact && <span>{label}</span>}
          </button>
        )
      })}
    </div>
  )
}
