import * as React from 'react'
import { ArrowRight, FileCheck2, ShieldCheck, Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { consumeShouldShowWelcome } from '@/api/auth/authApi'
import { Button, TypewriterText } from '@/components/ui'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'
import { useAuthSession } from '../hooks/useAuth'

function getInitials(name?: string | null, email?: string | null): string {
  const source = (name || email || 'SG').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

export function WelcomeSplash(): React.ReactElement | null {
  const { t } = useTranslation()
  const { data } = useAuthSession()
  const reducedMotion = useReducedMotion()
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'

  const [visible, setVisible] = React.useState(false)
  const [exiting, setExiting] = React.useState(false)
  const [showName, setShowName] = React.useState(false)
  const [avatarFailed, setAvatarFailed] = React.useState(false)
  const exitTimerRef = React.useRef<number | null>(null)

  const dismiss = React.useCallback(() => {
    setExiting(true)
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current)
    }
    exitTimerRef.current = window.setTimeout(() => {
      setVisible(false)
      setExiting(false)
    }, reducedMotion ? 10 : 380)
  }, [reducedMotion])

  React.useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current)
      }
    }
  }, [])

  React.useEffect(() => {
    if (!data?.authenticated || !data.user) return
    if (!consumeShouldShowWelcome()) return

    setAvatarFailed(false)
    setExiting(false)
    setVisible(true)
    setShowName(reducedMotion)
    playUiSound('success')

    const nameTimer = window.setTimeout(() => {
      setShowName(true)
    }, reducedMotion ? 0 : 650)

    return () => {
      window.clearTimeout(nameTimer)
    }
  }, [data?.authenticated, data?.user, reducedMotion])

  React.useEffect(() => {
    if (!visible) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [dismiss, visible])

  if (!visible || !data?.user) return null

  const displayName = data.user.name || data.user.email
  const initials = getInitials(data.user.name, data.user.email)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t('auth.welcomeHeading')} — ${displayName}`}
      className={cn(
        'fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-bg-canvas/94 px-4 backdrop-blur-2xl',
        'transition-all duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]',
        exiting ? 'pointer-events-none scale-[1.03] opacity-0' : 'scale-100 opacity-100',
      )}
    >
      {/* Full-viewport aurora backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 sg-dot-grid opacity-70" />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full blur-3xl sg-animate-aurora',
          isDark ? 'bg-amber-600/14' : 'bg-purple-500/14',
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -right-20 bottom-1/4 h-96 w-96 rounded-full blur-3xl sg-animate-float-slow',
          isDark ? 'bg-zinc-400/10' : 'bg-pink-500/10',
        )}
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute left-1/2 top-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl',
          isDark ? 'bg-orange-500/10' : 'bg-blue-500/10',
        )}
      />

      {/* Centered frosted welcome card */}
      <div className="relative z-10 flex w-full max-w-xl flex-col items-center rounded-3xl border border-border-strong sg-glass-surface p-8 text-center shadow-lg sm:p-10 sg-animate-fade-up">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 rounded-t-3xl sg-brand-gradient"
        />

        {/* Google Avatar / Brand Halo */}
        <div className="relative mb-6 flex h-24 w-24 items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-dashed border-accent-primary/50 sg-animate-spin-slow"
          />
          <div
            aria-hidden="true"
            className={cn(
              'absolute -inset-2 rounded-full bg-gradient-to-tr blur-md',
              isDark
                ? 'from-amber-600/20 via-orange-500/15 to-zinc-400/15'
                : 'from-purple-500/20 via-pink-500/15 to-blue-500/20',
            )}
          />
          {data.user.picture && !avatarFailed ? (
            <img
              src={data.user.picture}
              alt={displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="relative h-20 w-20 rounded-full border-2 border-white/40 object-cover shadow-md"
            />
          ) : (
            <div className="relative flex h-20 w-20 items-center justify-center rounded-full border-2 border-white/30 sg-pinky-purple text-2xl font-bold text-white shadow-md">
              {initials}
            </div>
          )}
          <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border border-border-strong bg-bg-surface text-accent-pink shadow-sm">
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        {/* Verified Google badge */}
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-accent-primary/30 bg-accent-soft px-3.5 py-1 text-xs font-semibold text-accent-primary">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('auth.welcomeBadge')}</span>
        </div>

        {/* Animated Welcome Heading */}
        <h2 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          <TypewriterText mode="viewport" speedMs={30} text={t('auth.welcomeHeading')} />
        </h2>

        {/* Animated Google User Name */}
        <div className="mt-3 min-h-[2.5rem] w-full">
          {showName && (
            <p className="inline-flex flex-wrap items-center justify-center gap-2 text-2xl font-bold tracking-tight sg-brand-text-gradient sm:text-3xl sg-animate-fade-up">
              <Sparkles className="h-5 w-5 shrink-0 text-accent-pink" aria-hidden="true" />
              <TypewriterText mode="viewport" speedMs={32} text={displayName} className="w-auto" />
            </p>
          )}
        </div>

        {data.user.email && data.user.name && (
          <p className="mt-1 text-xs font-medium text-ink-muted">{data.user.email}</p>
        )}

        <p className="mt-5 text-xs text-ink-secondary sm:text-sm">
          {t('auth.enteringWorkspace')}
        </p>

        {/* Explicit Continue Button */}
        <Button
          variant="primary"
          size="lg"
          onClick={dismiss}
          className="mt-7 h-12 px-8 text-base shadow-md"
        >
          <span>{t('auth.skipSplash')}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}
