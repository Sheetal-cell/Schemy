import * as React from 'react'
import { Activity, ArrowLeft, Cpu, Database } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Skeleton } from '@/components/ui'
import { useTraceDetail } from '@/features/traces'
import { formatLatency, formatTimestamp, formatUsd } from '@/utils/formatters'

export default function TraceDetailPage(): React.ReactElement {
  const { traceId } = useParams<{ traceId: string }>()
  const { t } = useTranslation()
  const { data, isLoading, isError } = useTraceDetail(traceId)

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-44 w-full" />
      </div>
    )
  }

  if (isError || !data?.trace) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title="Trace not found"
          description="The requested trace ID does not exist or the backend trace API is unavailable."
          action={
            <Link to="/trace">
              <Button variant="outline">{t('traces.backToTraces')}</Button>
            </Link>
          }
        />
      </div>
    )
  }

  const trace = data.trace
  const totalStageMs = Math.max(
    1,
    trace.stage_timings_ms.retrieval +
      trace.stage_timings_ms.rerank +
      trace.stage_timings_ms.rule_engine +
      trace.stage_timings_ms.generation,
  )

  const stages = [
    { label: 'Retrieval', value: trace.stage_timings_ms.retrieval, color: 'bg-accent-blue' },
    { label: 'Rerank', value: trace.stage_timings_ms.rerank, color: 'bg-indigo-400' },
    { label: 'Rule Engine', value: trace.stage_timings_ms.rule_engine, color: 'bg-emerald-500' },
    { label: 'Generation', value: trace.stage_timings_ms.generation, color: 'bg-accent-primary' },
  ]

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <Link
          to="/trace"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-accent-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t('traces.backToTraces')}</span>
        </Link>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-ink-primary">
              {trace.trace_id}
            </span>
            <Badge tone={trace.mode === 'REFUSAL' ? 'ineligible' : 'accent'}>{trace.mode}</Badge>
            <Badge tone="neutral">{trace.lang.toUpperCase()}</Badge>
            {data.isFixtureDemo && <Badge tone="blue">Fixture Demo</Badge>}
          </div>
          <span className="text-xs text-ink-muted">{formatTimestamp(trace.created_at)}</span>
        </div>

        <p className="text-sm font-medium text-ink-primary">{trace.query_preview}</p>

        <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
          <div className="rounded-lg border border-border-subtle bg-bg-canvas p-3">
            <p className="text-[11px] text-ink-muted">Model / Provider</p>
            <p className="mt-0.5 text-xs font-semibold text-ink-primary">
              {trace.model} · {trace.provider}
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-bg-canvas p-3">
            <p className="text-[11px] text-ink-muted">Latency / TTFT</p>
            <p className="mt-0.5 text-xs font-semibold text-ink-primary">
              {formatLatency(trace.latency_ms)} / {formatLatency(trace.ttft_ms)}
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-bg-canvas p-3">
            <p className="text-[11px] text-ink-muted">Tokens (Prompt / Comp)</p>
            <p className="mt-0.5 text-xs font-semibold text-ink-primary">
              {trace.prompt_tokens} / {trace.completion_tokens}
            </p>
          </div>
          <div className="rounded-lg border border-border-subtle bg-bg-canvas p-3">
            <p className="text-[11px] text-ink-muted">Est. Cost / Cache</p>
            <p className="mt-0.5 text-xs font-semibold text-ink-primary">
              {formatUsd(trace.est_cost_usd)} · {trace.cache_hit ? 'HIT' : 'MISS'}
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Stage timings */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-accent-primary" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink-primary">{t('traces.stageTimings')}</h3>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {stages.map((stage) => {
              const pct = Math.round((stage.value / totalStageMs) * 100)
              return (
                <div key={stage.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-ink-secondary">{stage.label}</span>
                    <span className="font-mono text-ink-primary">{stage.value} ms</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-bg-muted">
                    <div
                      className={`h-full rounded-full ${stage.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}

            {trace.verdict_summary.length > 0 && (
              <div className="border-t border-border-subtle pt-3">
                <p className="text-xs font-semibold text-ink-secondary">Verdict Summary</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {trace.verdict_summary.map((v, idx) => (
                    <Badge key={`${v}-${idx}`} tone="accent">
                      {v}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Retrieved chunks */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-accent-blue" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink-primary">
                {t('traces.retrievedChunks')}
              </h3>
            </div>
          </CardHeader>
          <CardContent>
            {trace.retrieved_chunks.length === 0 ? (
              <p className="text-xs text-ink-muted">
                No chunks retrieved (e.g., request refused or blocked prior to retrieval).
              </p>
            ) : (
              <div className="space-y-2.5">
                {trace.retrieved_chunks.map((chunk) => (
                  <div
                    key={chunk.chunk_id}
                    className="rounded-lg border border-border-subtle bg-bg-canvas p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-medium text-ink-primary">
                        {chunk.document_id} · p.{chunk.page_number}
                      </span>
                      <Badge tone="blue">score {chunk.score.toFixed(2)}</Badge>
                    </div>
                    <p className="mt-1.5 text-ink-secondary">{chunk.snippet}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
