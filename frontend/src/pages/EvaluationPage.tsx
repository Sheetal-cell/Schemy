import * as React from 'react'
import { BarChart3, Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { EmptyState } from '@/components/ui'

export default function EvaluationPage(): React.ReactElement {
  const { t } = useTranslation()

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="space-y-1.5 border-b border-border-subtle pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          {t('eval.title')}
        </h1>
        <p className="text-sm text-ink-secondary sm:text-base">{t('eval.subtitle')}</p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-status-needsInfoBorder bg-status-needsInfoBg/70 p-4 text-sm text-ink-primary">
        <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('eval.pendingNotice')}</span>
      </div>

      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title={t('eval.noEndpointTitle')}
        description={t('eval.noEndpointDesc')}
      />
    </div>
  )
}
