import * as React from 'react'
import { AlertCircle, FileUp, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, EmptyState, Skeleton } from '@/components/ui'
import { GoogleSignInCard, useAuthSession } from '@/features/auth'
import { PdfWorkflowWorkspace } from '@/features/pdf'

export default function PdfReviewPage(): React.ReactElement {
  const { t } = useTranslation()
  const { data: auth, isLoading, isError, refetch } = useAuthSession()

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="space-y-1.5 border-b border-border-subtle pb-5">
        <div className="flex items-center gap-2.5">
          <FileUp className="h-6 w-6 text-accent-primary" aria-hidden="true" />
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            {t('pdf.pageTitle')}
          </h1>
        </div>
        <p className="text-sm text-ink-secondary sm:text-base">{t('pdf.pageSubtitle')}</p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-36 w-full" />
        </div>
      ) : isError || !auth ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-status-ineligible" />}
          title={t('auth.statusUnavailableTitle')}
          description={t('auth.statusUnavailableDesc')}
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              <RotateCw className="h-4 w-4" />
              <span>{t('chat.retry')}</span>
            </Button>
          }
        />
      ) : !auth.authenticated ? (
        <GoogleSignInCard loginAvailable={auth.login_available} />
      ) : (
        <PdfWorkflowWorkspace />
      )}
    </div>
  )
}
