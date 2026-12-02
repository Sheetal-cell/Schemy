import * as React from 'react'
import { LogIn, LogOut, UserCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { startGoogleLoginRedirect } from '@/api/auth/authApi'
import { Button } from '@/components/ui'
import { useAuthSession, useLogout } from '../hooks/useAuth'

export function SidebarAuthStatus(): React.ReactElement | null {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useAuthSession()
  const logout = useLogout()

  if (isLoading || isError || !data) {
    return null
  }

  if (data.authenticated && data.user) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-canvas px-2.5 py-2 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <UserCheck className="h-3.5 w-3.5 shrink-0 text-status-eligible" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate font-medium text-ink-primary">
              {data.user.name || data.user.email}
            </p>
            <p className="truncate text-[10px] text-ink-muted">{data.user.email}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          aria-label={t('auth.signOut')}
          title={t('auth.signOut')}
          className="h-7 w-7 shrink-0"
        >
          <LogOut className="h-3.5 w-3.5" />
        </Button>
      </div>
    )
  }

  if (!data.login_available) {
    return null
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => startGoogleLoginRedirect()}
      className="w-full justify-start text-xs"
    >
      <LogIn className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
      <span className="truncate">{t('auth.signInWithGoogle')}</span>
    </Button>
  )
}
