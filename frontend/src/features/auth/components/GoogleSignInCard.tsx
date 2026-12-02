import * as React from 'react'
import { AlertCircle, LogIn, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { startGoogleLoginRedirect } from '@/api/auth/authApi'
import { Button, Card, CardContent, CardHeader } from '@/components/ui'

export interface GoogleSignInCardProps {
  loginAvailable: boolean
  isLoading?: boolean
}

export function GoogleSignInCard({
  loginAvailable,
  isLoading = false,
}: GoogleSignInCardProps): React.ReactElement {
  const { t } = useTranslation()

  const handleLogin = () => {
    startGoogleLoginRedirect()
  }

  return (
    <Card spotlight className="mx-auto max-w-xl p-2">
      <CardHeader className="space-y-2">
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent-soft text-accent-primary">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-ink-primary">{t('auth.signInTitle')}</h2>
        <p className="text-sm text-ink-secondary">{t('auth.signInDescription')}</p>
      </CardHeader>

      <CardContent className="space-y-4">
        {!loginAvailable && !isLoading && (
          <div className="flex items-start gap-2 rounded-xl border border-status-needsInfoBorder bg-status-needsInfoBg/70 p-3 text-xs text-ink-primary">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-status-needsInfo" aria-hidden="true" />
            <span>{t('auth.oauthNotConfigured')}</span>
          </div>
        )}

        <Button
          variant="primary"
          size="lg"
          onClick={handleLogin}
          disabled={!loginAvailable || isLoading}
          className="w-full sm:w-auto"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{t('auth.signInWithGoogle')}</span>
        </Button>
      </CardContent>
    </Card>
  )
}
