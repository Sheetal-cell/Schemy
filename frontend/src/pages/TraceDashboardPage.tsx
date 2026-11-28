import * as React from 'react'
import { Activity, Info, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { ChatMode } from '@/api/schema'
import { Badge, Card, EmptyState, Input, Reveal, Select, Skeleton } from '@/components/ui'
import { TraceLatencyChart, useTraceSummary } from '@/features/traces'
import { useDebounce } from '@/hooks/useDebounce'
import { formatLatency, formatPercent, formatTimestamp, formatUsd } from '@/utils/formatters'

export default function TraceDashboardPage(): React.ReactElement {
  const { t } = useTranslation()
  const { data, isLoading, isError } = useTraceSummary()
  const [search, setSearch] = React.useState('')
  const [modeFilter, setModeFilter] = React.useState<ChatMode | ''>('')
  const debouncedSearch = useDebounce(search, 200)

  const filteredTraces = React.useMemo(() => {
    const traces = data?.traces ?? []
    const q = debouncedSearch.trim().toLowerCase()
    return traces.filter((tr) => {
      if (modeFilter && tr.mode !== modeFilter) return false
      if (!q) return true
      return (
        tr.trace_id.toLowerCase().includes(q) ||
        tr.query_preview.toLowerCase().includes(q)
      )
    })
  }, [data?.traces, debouncedSearch, modeFilter])

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full" />
          ))}
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<Activity className="h-5 w-5" />}
          title={t('traces.unavailableTitle')}
          description={t('traces.unavailableDescription')}
        />
      </div>
    )
  }

  const kpis = [
    { label: t('traces.totalRequests'), value: String(data.total_requests) },
    { label: t('traces.p50Latency'), value: formatLatency(data.p50_latency_ms) },
    { label: t('traces.p95Latency'), value: formatLatency(data.p95_latency_ms) },
    { label: t('traces.avgTtft'), value: formatLatency(data.avg_ttft_ms) },
    { label: t('traces.totalTokens'), value: data.total_tokens.toLocaleString('en-IN') },
    { label: t('traces.estCost'), value: formatUsd(data.total_est_cost_usd) },
    { label: t('traces.refusalRate'), value: formatPercent(data.refusal_rate) },
    { label: t('traces.cacheHitRate'), value: formatPercent(data.cache_hit_rate) },
  ]

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="space-y-1.5 border-b border-border-subtle pb-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            {t('traces.title')}
          </h1>
          {data.is_fixture_demo && <Badge tone="accent">Fixture Demo</Badge>}
        </div>
        <p className="text-sm text-ink-secondary sm:text-base">{t('traces.subtitle')}</p>
      </div>

      {data.is_fixture_demo && (
        <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-accent-soft/70 p-4 text-sm text-ink-primary">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
          <span>{t('traces.fixtureNotice')}</span>
        </div>
      )}

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {kpis.map((kpi, idx) => (
          <Reveal key={kpi.label} delayMs={idx * 45}>
            <Card interactive className="p-5">
              <p className="text-xs font-medium text-ink-muted sm:text-sm">{kpi.label}</p>
              <p className="mt-2 text-xl font-bold text-ink-primary sm:text-2xl">{kpi.value}</p>
            </Card>
          </Reveal>
        ))}
      </div>

      {/* Latency chart */}
      {data.traces.length > 0 && (
        <Reveal delayMs={100}>
          <TraceLatencyChart traces={data.traces} />
        </Reveal>
      )}

      {/* Filters + table */}
      <Reveal delayMs={120}>
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-border-subtle p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                aria-label={t('traces.searchPlaceholder')}
                placeholder={t('traces.searchPlaceholder')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                aria-label={t('traces.filterMode')}
                value={modeFilter}
                placeholder={t('traces.filterMode')}
                options={[
                  { value: 'ELIGIBILITY', label: 'ELIGIBILITY' },
                  { value: 'QA', label: 'QA' },
                  { value: 'REFUSAL', label: 'REFUSAL' },
                ]}
                onChange={(e) => setModeFilter(e.target.value as ChatMode | '')}
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border-subtle bg-bg-subtle text-xs text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-medium">Trace ID</th>
                  <th className="px-4 py-3 font-medium">Query Preview</th>
                  <th className="px-4 py-3 font-medium">Mode</th>
                  <th className="px-4 py-3 font-medium">Latency</th>
                  <th className="px-4 py-3 font-medium">Tokens</th>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredTraces.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-ink-muted">
                      No matching traces found.
                    </td>
                  </tr>
                ) : (
                  filteredTraces.map((tr) => (
                    <tr key={tr.trace_id} className="transition-colors hover:bg-bg-subtle/60">
                      <td className="px-4 py-3.5 font-mono text-xs">
                        <Link
                          to={`/trace/${tr.trace_id}`}
                          className="font-medium text-accent-primary hover:underline"
                        >
                          {tr.trace_id}
                        </Link>
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-ink-primary">
                        {tr.query_preview}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          tone={
                            tr.mode === 'REFUSAL'
                              ? 'ineligible'
                              : tr.mode === 'ELIGIBILITY'
                                ? 'accent'
                                : 'blue'
                          }
                        >
                          {tr.mode}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-ink-secondary">
                        {formatLatency(tr.latency_ms)}
                      </td>
                      <td className="px-4 py-3.5 text-ink-secondary">
                        {tr.prompt_tokens + tr.completion_tokens}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-muted">
                        {formatTimestamp(tr.created_at)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </Reveal>
    </div>
  )
}
