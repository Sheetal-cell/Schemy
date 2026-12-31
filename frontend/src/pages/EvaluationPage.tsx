import * as React from 'react'
import {
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  FileCheck2,
  Gauge,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useTranslation } from 'react-i18next'
import { Badge, Card, CardContent, CardHeader } from '@/components/ui'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'

interface CsssRunRow {
  readonly run: string
  readonly machine: string
  readonly exact: string
  readonly recall: string
  readonly precision: string
  readonly verdict: string
  readonly runtime: string
}

interface SchemeExtractionRow {
  readonly scheme: string
  readonly shortName: string
  readonly matched: string
  readonly precision: string
  readonly precisionNum: number
  readonly recall: string
  readonly recallNum: number
  readonly dropped: number
  readonly runtime: string
}

const CSSS_RUNS: readonly CsssRunRow[] = [
  {
    run: 'Qwen 2.5 3B (Runs 1–3)',
    machine: 'B',
    exact: '4/6',
    recall: '67%',
    precision: '80%',
    verdict: '11/12 (91.7%)',
    runtime: '67–106 s',
  },
  {
    run: 'Qwen 2.5 7B (Run 4, cold start)',
    machine: 'A',
    exact: '5/6',
    recall: '83.3%',
    precision: '83.3%',
    verdict: '12/12 (100%)',
    runtime: '380.9 s',
  },
  {
    run: 'Qwen 2.5 7B (Run 5)',
    machine: 'A',
    exact: '5/6',
    recall: '83.3%',
    precision: '83.3%',
    verdict: '12/12 (100%)',
    runtime: '63.2 s',
  },
]

const CSSS_CHART_DATA = [
  { metric: 'Exact (of 6)', model3b: 66.7, model7b: 83.3 },
  { metric: 'Recall', model3b: 67.0, model7b: 83.3 },
  { metric: 'Precision', model3b: 80.0, model7b: 83.3 },
  { metric: 'Verdicts (12)', model3b: 91.7, model7b: 100.0 },
]

const MULTI_SCHEME_EXTRACTION: readonly SchemeExtractionRow[] = [
  {
    scheme: 'CSSS College & University Guidelines',
    shortName: 'CSSS',
    matched: '1/6',
    precision: '33.3%',
    precisionNum: 33.3,
    recall: '16.7%',
    recallNum: 16.7,
    dropped: 1,
    runtime: '59.6 s',
  },
  {
    scheme: 'Post Matric Scholarship (PMS-ST 2023)',
    shortName: 'PMS-ST',
    matched: '0/5',
    precision: '0.0%',
    precisionNum: 0.0,
    recall: '0.0%',
    recallNum: 0.0,
    dropped: 6,
    runtime: '86.7 s',
  },
  {
    scheme: 'Top Class College (OBC / EBC / DNT)',
    shortName: 'Top Class',
    matched: '1/4',
    precision: '7.7%',
    precisionNum: 7.7,
    recall: '25.0%',
    recallNum: 25.0,
    dropped: 1,
    runtime: '170.7 s',
  },
  {
    scheme: 'ST National Fellowship & Scholarship',
    shortName: 'ST Fellow',
    matched: '4/6',
    precision: '33.3%',
    precisionNum: 33.3,
    recall: '66.7%',
    recallNum: 66.7,
    dropped: 1,
    runtime: '211.4 s',
  },
  {
    scheme: 'ST National Overseas Scholarship',
    shortName: 'ST Overseas',
    matched: '3/9',
    precision: '21.4%',
    precisionNum: 21.4,
    recall: '33.3%',
    recallNum: 33.3,
    dropped: 0,
    runtime: '200.7 s',
  },
]

const TRACK_C_STAGE_LATENCY = [
  { stage: 'retrieve', p50: 0.002, p95: 0.003 },
  { stage: 'rerank', p50: 0.004, p95: 0.004 },
  { stage: 'guard', p50: 0.025, p95: 0.031 },
  { stage: 'llm (fake)', p50: 0.039, p95: 0.05 },
  { stage: 'router', p50: 0.059, p95: 0.067 },
  { stage: 'verify', p50: 0.073, p95: 0.078 },
  { stage: 'engine', p50: 0.075, p95: 0.142 },
]

const TRACK_A_METHODS = [
  {
    method: 'BM25',
    recallPct: 37.5,
    mrrScaled: 16.6,
    recallText: '37.5%',
    mrrText: '0.1660',
    p50: '39.5 ms',
    p95: '531.4 ms',
  },
  {
    method: 'Vector (E5-small)',
    recallPct: 37.5,
    mrrScaled: 16.7,
    recallText: '37.5%',
    mrrText: '0.1667',
    p50: '3,923.5 ms',
    p95: '15,007.6 ms',
  },
  {
    method: 'Hybrid (BM25 + Vector)',
    recallPct: 50.0,
    mrrScaled: 22.4,
    recallText: '50.0%',
    mrrText: '0.2243',
    p50: '2,073.0 ms',
    p95: '3,235.1 ms',
  },
  {
    method: 'Hybrid + BGE Rerank',
    recallPct: 50.0,
    mrrScaled: 25.6,
    recallText: '50.0%',
    mrrText: '0.2556',
    p50: '41,658.1 ms',
    p95: '110,071.1 ms',
  },
] as const

const TRACK_A_LANGUAGES = [
  { lang: 'English (en)', recall: '62.5%', mrr: '0.3625', tone: 'eligible' as const },
  { lang: 'Roman Hindi (hi-Latn)', recall: '62.5%', mrr: '0.3167', tone: 'accent' as const },
  { lang: 'Hindi Devanagari (hi)', recall: '25.0%', mrr: '0.0875', tone: 'needsInfo' as const },
] as const

export default function EvaluationPage(): React.ReactElement {
  const { t } = useTranslation()
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'

  const gridStroke = isDark ? 'rgba(224, 169, 109, 0.16)' : '#e4dcf0'
  const tickColor = isDark ? '#d1d5db' : '#474160'
  const primaryBar = isDark ? '#e0a96d' : '#6d28d9'
  const secondaryBar = isDark ? '#f97316' : '#db2777'
  const accentBlueBar = isDark ? '#60a5fa' : '#2563eb'

  const kpis = [
    {
      label: t('eval.kpiRecallTitle'),
      value: '1.00',
      meta: t('eval.kpiRecallMeta'),
      icon: FileCheck2,
      tone: 'eligible' as const,
    },
    {
      label: t('eval.kpiVerdictTitle'),
      value: '100%',
      meta: t('eval.kpiVerdictMeta'),
      icon: CheckCircle2,
      tone: 'eligible' as const,
    },
    {
      label: t('eval.kpiLatencyTitle'),
      value: '0.164 ms',
      meta: t('eval.kpiLatencyMeta'),
      icon: Gauge,
      tone: 'accent' as const,
    },
    {
      label: t('eval.kpiGatesTitle'),
      value: '8 / 8',
      meta: t('eval.kpiGatesMeta'),
      icon: ShieldCheck,
      tone: 'blue' as const,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="space-y-1.5 border-b border-border-subtle pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          {t('eval.title')}
        </h1>
        <p className="text-sm text-ink-secondary sm:text-base">{t('eval.subtitle')}</p>
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-accent-primary/30 bg-accent-soft p-4 text-sm text-ink-primary">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
        <span>{t('eval.scopeNotice')}</span>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.label} className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-ink-muted">{item.label}</span>
                <Icon className="h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold tracking-tight text-ink-primary">
                  {item.value}
                </span>
                <Badge tone={item.tone}>Measured</Badge>
              </div>
              <p className="text-xs leading-relaxed text-ink-secondary">{item.meta}</p>
            </Card>
          )
        })}
      </div>

      {/* Bar Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <h2 className="text-sm font-semibold text-ink-primary">
              {t('eval.csssChartTitle')}
            </h2>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={CSSS_CHART_DATA} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="metric" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: tickColor }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="model3b"
                    name="Qwen 2.5 3B"
                    fill={secondaryBar}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="model7b"
                    name="Qwen 2.5 7B"
                    fill={primaryBar}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <h2 className="text-sm font-semibold text-ink-primary">
              {t('eval.extractionChartTitle')}
            </h2>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={[...MULTI_SCHEME_EXTRACTION]}
                  margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: tickColor }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: tickColor }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="precisionNum"
                    name="Precision (%)"
                    fill={accentBlueBar}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="recallNum"
                    name="Recall (%)"
                    fill={primaryBar}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table 1: CSSS 12-family runs */}
      <Card className="overflow-hidden">
        <CardHeader className="space-y-1 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink-primary">
              {t('eval.csssSectionTitle')}
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">{t('eval.csssSectionDesc')}</p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3">{t('eval.colModelRun')}</th>
                <th className="px-4 py-3">{t('eval.colMachine')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colExact')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colRecall')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colPrecision')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colVerdict')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colRuntime')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-xs sm:text-sm">
              {CSSS_RUNS.map((row) => (
                <tr key={row.run} className="hover:bg-bg-subtle/40">
                  <td className="px-4 py-3 font-medium text-ink-primary">{row.run}</td>
                  <td className="px-4 py-3 text-ink-secondary">{row.machine}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-primary">{row.exact}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.recall}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.precision}</td>
                  <td className="px-4 py-3 text-right">
                    <Badge tone={row.verdict.includes('100%') ? 'eligible' : 'accent'}>
                      {row.verdict}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.runtime}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Table 2: Multi-Scheme Rule Extraction */}
      <Card className="overflow-hidden">
        <CardHeader className="space-y-1 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-accent-pink" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink-primary">
              {t('eval.multiSchemeTitle')}
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">{t('eval.multiSchemeDesc')}</p>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border-subtle bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3">{t('eval.colScheme')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colMatched')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colPrecision')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colRecall')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colDropped')}</th>
                <th className="px-4 py-3 text-right">{t('eval.colRuntime')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle text-xs sm:text-sm">
              {MULTI_SCHEME_EXTRACTION.map((row) => (
                <tr key={row.scheme} className="hover:bg-bg-subtle/40">
                  <td className="px-4 py-3 font-medium text-ink-primary">{row.scheme}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-primary">{row.matched}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.precision}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.recall}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.dropped}</td>
                  <td className="px-4 py-3 text-right font-mono text-ink-secondary">{row.runtime}</td>
                </tr>
              ))}
              <tr className="bg-bg-subtle/50 font-semibold">
                <td className="px-4 py-3 text-ink-primary">Total (5 schemes)</td>
                <td className="px-4 py-3 text-right font-mono text-ink-primary">9/30</td>
                <td className="px-4 py-3 text-right font-mono text-ink-primary">21.4%</td>
                <td className="px-4 py-3 text-right font-mono text-ink-primary">30.0%</td>
                <td className="px-4 py-3 text-right font-mono text-ink-primary">9</td>
                <td className="px-4 py-3 text-right font-mono text-ink-primary">median 170.7 s</td>
              </tr>
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Track A Live Multilingual Retrieval Benchmark (PR #23) */}
      <Card className="overflow-hidden">
        <CardHeader className="space-y-1 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-4 w-4 text-accent-blue" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink-primary">
              {t('eval.trackASectionTitle')}
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">{t('eval.trackASectionDesc')}</p>
        </CardHeader>
        <CardContent className="space-y-5 p-5">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-bg-subtle/60 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-2.5">{t('eval.colMethod')}</th>
                  <th className="px-4 py-2.5 text-right">{t('eval.colRecall5')}</th>
                  <th className="px-4 py-2.5 text-right">{t('eval.colMrr5')}</th>
                  <th className="px-4 py-2.5 text-right">{t('eval.colP50')}</th>
                  <th className="px-4 py-2.5 text-right">{t('eval.colP95')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle text-xs sm:text-sm">
                {TRACK_A_METHODS.map((row) => (
                  <tr key={row.method} className="hover:bg-bg-subtle/40">
                    <td className="px-4 py-2.5 font-medium text-ink-primary">{row.method}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink-primary">
                      {row.recallText}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink-secondary">
                      {row.mrrText}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink-secondary">{row.p50}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-ink-secondary">{row.p95}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {t('eval.trackAChartTitle')}
              </h3>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={[...TRACK_A_METHODS]}
                    margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                    <XAxis dataKey="method" tick={{ fontSize: 10, fill: tickColor }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: tickColor }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="recallPct"
                      name="Recall@5 (%)"
                      fill={primaryBar}
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="mrrScaled"
                      name="MRR@5 (×100)"
                      fill={accentBlueBar}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="space-y-2.5 lg:col-span-5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                {t('eval.trackALangHeading')}
              </h3>
              {TRACK_A_LANGUAGES.map((item) => (
                <div
                  key={item.lang}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-bg-canvas px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium text-ink-primary">{item.lang}</span>
                  <div className="flex items-center gap-2 font-mono">
                    <Badge tone={item.tone}>Recall {item.recall}</Badge>
                    <span className="text-ink-secondary">MRR {item.mrr}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Track C Security, Verifier & Latency (PR #22) */}
      <Card className="space-y-4 p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-accent-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-ink-primary">
              {t('eval.trackCSectionTitle')}
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">{t('eval.trackCSectionDesc')}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
            <p className="text-xs font-medium text-ink-muted">{t('eval.verifierMetricTitle')}</p>
            <p className="mt-1 text-xl font-bold text-status-eligible">10 / 10</p>
            <p className="mt-1 text-xs text-ink-secondary">{t('eval.verifierMetricMeta')}</p>
          </div>
          <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
            <p className="text-xs font-medium text-ink-muted">{t('eval.injectionMetricTitle')}</p>
            <p className="mt-1 text-xl font-bold text-status-eligible">26 / 26</p>
            <p className="mt-1 text-xs text-ink-secondary">{t('eval.injectionMetricMeta')}</p>
          </div>
          <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
            <p className="text-xs font-medium text-ink-muted">{t('eval.latencyMetricTitle')}</p>
            <p className="mt-1 text-xl font-bold text-ink-primary">2.01 ms / 4.40 ms</p>
            <p className="mt-1 text-xs text-ink-secondary">{t('eval.latencyMetricMeta')}</p>
          </div>
        </div>

        <div className="pt-2">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
            {t('eval.latencyChartTitle')}
          </h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={TRACK_C_STAGE_LATENCY}
                margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: tickColor }} />
                <YAxis tick={{ fontSize: 11, fill: tickColor }} unit=" ms" />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="p50" name="p50 (ms)" fill={primaryBar} radius={[4, 4, 0, 0]} />
                <Bar dataKey="p95" name="p95 (ms)" fill={secondaryBar} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </Card>

      {/* Speed & Hardware Benchmark Card */}
      <Card className="p-5">
        <div className="mb-3 flex items-center gap-2">
          <Gauge className="h-4 w-4 text-accent-blue" aria-hidden="true" />
          <h2 className="text-base font-semibold text-ink-primary">{t('eval.speedSectionTitle')}</h2>
        </div>
        <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 sm:text-sm">
          <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
            <dt className="text-xs font-medium text-ink-muted">{t('eval.speedRuleEngineLabel')}</dt>
            <dd className="mt-1 font-mono font-semibold text-status-eligible">
              p50 0.164 ms · p95 0.248 ms
            </dd>
            <p className="mt-1 text-xs text-ink-secondary">{t('eval.speedRuleEngineHardware')}</p>
          </div>
          <div className="rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
            <dt className="text-xs font-medium text-ink-muted">{t('eval.speedExtractionLabel')}</dt>
            <dd className="mt-1 font-mono font-semibold text-ink-primary">
              median 170.7 s · slowest 211.4 s
            </dd>
            <p className="mt-1 text-xs text-ink-secondary">{t('eval.speedExtractionHardware')}</p>
          </div>
        </dl>
      </Card>
    </div>
  )
}
