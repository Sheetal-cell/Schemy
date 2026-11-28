import * as React from 'react'
import { BarChart3, CheckCircle2, Info, ShieldCheck, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Card, CardContent, CardHeader, EmptyState, Reveal, Select, Skeleton } from '@/components/ui'
import { EvalMetricsChart, useEvalRuns } from '@/features/evaluation'
import { formatLatency, formatPercent } from '@/utils/formatters'

export default function EvaluationPage(): React.ReactElement {
  const { t } = useTranslation()
  const { data: runs, isLoading, isError } = useEvalRuns()
  const [selectedRunId, setSelectedRunId] = React.useState<string>('')

  const activeRun = React.useMemo(() => {
    if (!runs || runs.length === 0) return null
    return runs.find((r) => r.run_id === selectedRunId) ?? runs[0]
  }, [runs, selectedRunId])

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full" />
          ))}
        </div>
      </div>
    )
  }

  if (isError || !activeRun) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" />}
          title="Evaluation endpoint unavailable"
          description="Could not load evaluation runs from `/api/v1/eval/runs`."
        />
      </div>
    )
  }

  const metricCards = [
    { label: t('eval.recallAt5'), value: formatPercent(activeRun.recall_at_5) },
    { label: t('eval.mrr'), value: activeRun.mrr !== null ? activeRun.mrr.toFixed(3) : '—' },
    { label: t('eval.verdictAccuracy'), value: formatPercent(activeRun.verdict_accuracy) },
    { label: t('eval.extractionAccuracy'), value: formatPercent(activeRun.extraction_accuracy) },
    { label: t('eval.refusalRecall'), value: formatPercent(activeRun.refusal_recall) },
    { label: t('eval.falseRefusalRate'), value: formatPercent(activeRun.false_refusal_rate) },
    { label: t('eval.injectionBlockRate'), value: formatPercent(activeRun.injection_block_rate) },
    {
      label: 'p50 / p95',
      value:
        activeRun.p50_ms !== null
          ? `${formatLatency(activeRun.p50_ms)} / ${formatLatency(activeRun.p95_ms)}`
          : '—',
    },
  ]

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {t('eval.title')}
            </h1>
            {activeRun.is_fixture_demo && <Badge tone="accent">Pending Baseline</Badge>}
          </div>
          <p className="text-sm text-ink-secondary sm:text-base">{t('eval.subtitle')}</p>
        </div>

        <div className="w-full sm:w-72">
          <Select
            label={t('eval.runSelector')}
            value={activeRun.run_id}
            options={(runs ?? []).map((r) => ({ value: r.run_id, label: r.label }))}
            onChange={(e) => setSelectedRunId(e.target.value)}
          />
        </div>
      </div>

      {activeRun.is_fixture_demo && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-sm text-amber-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('eval.pendingNotice')}</span>
        </div>
      )}

      {/* KPI metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {metricCards.map((card, idx) => (
          <Reveal key={card.label} delayMs={idx * 45}>
            <Card interactive className="p-5">
              <p className="text-xs font-medium text-ink-muted sm:text-sm">{card.label}</p>
              <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">{card.value}</p>
            </Card>
          </Reveal>
        ))}
      </div>

      {/* Chart */}
      <Reveal delayMs={100}>
        <EvalMetricsChart run={activeRun} />
      </Reveal>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Injection test results */}
        <Reveal delayMs={120}>
          <Card className="h-full">
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent-primary" aria-hidden="true" />
                <h3 className="text-base font-semibold text-ink-primary">{t('eval.injectionTests')}</h3>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeRun.injection_tests.map((test) => (
                <div
                  key={test.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-border-subtle bg-bg-canvas p-3.5 text-sm"
                >
                  <div className="space-y-1">
                    <p className="font-medium text-ink-primary">{test.prompt_preview}</p>
                    <p className="text-xs text-ink-muted">
                      Expected: {test.expected} · Fixture actual: {test.actual}
                    </p>
                  </div>
                  <Badge tone={test.passed ? 'eligible' : 'ineligible'}>
                    {test.passed ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{test.passed ? 'PASS' : 'FAIL'}</span>
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </Reveal>

        {/* Ablation results */}
        <Reveal delayMs={180}>
          <Card className="h-full">
            <CardHeader>
              <h3 className="text-base font-semibold text-ink-primary">{t('eval.ablationResults')}</h3>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full min-w-[380px] text-left text-sm">
                <thead className="border-b border-border-subtle text-xs text-ink-muted">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Variant</th>
                    <th className="px-3 py-2.5 font-medium">Recall@5</th>
                    <th className="px-3 py-2.5 font-medium">MRR</th>
                    <th className="py-2.5 pl-3 font-medium">Verdict Acc</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {activeRun.ablation_results.map((row) => (
                    <tr key={row.variant}>
                      <td className="py-3 pr-3 font-medium text-ink-primary">{row.variant}</td>
                      <td className="px-3 py-3 text-ink-secondary">
                        {formatPercent(row.recall_at_5)}
                      </td>
                      <td className="px-3 py-3 text-ink-secondary">
                        {row.mrr !== null ? row.mrr.toFixed(3) : '—'}
                      </td>
                      <td className="py-3 pl-3 text-ink-secondary">
                        {formatPercent(row.verdict_accuracy)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </Reveal>
      </div>

      {/* Failed cases */}
      <Reveal delayMs={200}>
        <Card>
          <CardHeader>
            <h3 className="text-base font-semibold text-ink-primary">{t('eval.failedCases')}</h3>
          </CardHeader>
          <CardContent>
            {activeRun.failed_cases.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No failed evaluation cases recorded yet (baseline evaluation pending).
              </p>
            ) : (
              <div className="space-y-2.5">
                {activeRun.failed_cases.map((item) => (
                  <div
                    key={item.case_id}
                    className="rounded-xl border border-status-ineligibleBorder bg-status-ineligibleBg/50 p-3.5 text-sm"
                  >
                    <p className="font-semibold text-ink-primary">
                      {item.case_id}: {item.query}
                    </p>
                    <p className="mt-1 text-ink-secondary">
                      Expected {item.expected}, got {item.actual} — {item.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </Reveal>
    </div>
  )
}
