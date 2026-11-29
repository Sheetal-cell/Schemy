import * as React from 'react'
import { Activity, AlertCircle, RotateCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { normalizeApiError } from '@/api/errors'
import { Button, Card, EmptyState, Reveal, Skeleton } from '@/components/ui'
import { TraceLatencyChart, useTraceReport } from '@/features/traces'
import { formatLatency, formatUsd } from '@/utils/formatters'

export default function TraceDashboardPage(): React.ReactElement {
  const { t } = useTranslation()
  const { data, isLoading, isError, error, refetch } = useTraceReport()

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (isError || !data) {
    const normalized = isError ? normalizeApiError(error) : null
    const description =
      normalized?.code === 'NOT_FOUND'
        ? t('traces.routerNotMountedDesc')
        : normalized?.message || t('traces.unavailableDescription')

    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-status-ineligible" />}
          title={t('traces.unavailableTitle')}
          description={description}
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              <RotateCw className="h-4 w-4" />
              <span>{t('chat.retry')}</span>
            </Button>
          }
        />
      </div>
    )
  }

  const totalTokens = data.prompt_tokens + data.completion_tokens

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border-subtle pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            {t('traces.title')}
          </h1>
          <p className="text-sm text-ink-secondary sm:text-base">{t('traces.subtitle')}</p>
        </div>

        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          <RotateCw className="h-3.5 w-3.5" />
          <span>{t('traces.refresh')}</span>
        </Button>
      </div>

      {/* Real usage metrics from `GET /api/v1/traces/report` */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <Reveal>
          <Card interactive className="p-5">
            <p className="text-xs font-medium text-ink-muted sm:text-sm">
              {t('traces.promptTokens')}
            </p>
            <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">
              {data.prompt_tokens.toLocaleString('en-IN')}
            </p>
          </Card>
        </Reveal>
        <Reveal delayMs={60}>
          <Card interactive className="p-5">
            <p className="text-xs font-medium text-ink-muted sm:text-sm">
              {t('traces.completionTokens')}
            </p>
            <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">
              {data.completion_tokens.toLocaleString('en-IN')}
            </p>
          </Card>
        </Reveal>
        <Reveal delayMs={120}>
          <Card interactive className="p-5">
            <p className="text-xs font-medium text-ink-muted sm:text-sm">
              {t('traces.totalTokens')}
            </p>
            <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">
              {totalTokens.toLocaleString('en-IN')}
            </p>
          </Card>
        </Reveal>
        <Reveal delayMs={180}>
          <Card interactive className="p-5">
            <p className="text-xs font-medium text-ink-muted sm:text-sm">{t('traces.estCost')}</p>
            <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">
              {formatUsd(data.est_cost_usd)}
            </p>
          </Card>
        </Reveal>
      </div>

      {data.stage_metrics.length === 0 ? (
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title={t('traces.emptyTitle')}
          description={t('traces.emptyDescription')}
        />
      ) : (
        <>
          <Reveal delayMs={100}>
            <TraceLatencyChart stages={data.stage_metrics} />
          </Reveal>

          <Reveal delayMs={140}>
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-sm">
                  <thead className="border-b border-border-subtle bg-bg-subtle text-xs text-ink-muted">
                    <tr>
                      <th className="px-4 py-3 font-medium">Stage</th>
                      <th className="px-4 py-3 font-medium">Count</th>
                      <th className="px-4 py-3 font-medium">{t('traces.p50Latency')}</th>
                      <th className="px-4 py-3 font-medium">{t('traces.p95Latency')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {data.stage_metrics.map((row) => (
                      <tr key={row.stage}>
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-ink-primary">
                          {row.stage}
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">{row.count}</td>
                        <td className="px-4 py-3 text-ink-secondary">
                          {formatLatency(row.p50_latency_ms)}
                        </td>
                        <td className="px-4 py-3 text-ink-secondary">
                          {formatLatency(row.p95_latency_ms)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </Reveal>
        </>
      )}
    </div>
  )
}
