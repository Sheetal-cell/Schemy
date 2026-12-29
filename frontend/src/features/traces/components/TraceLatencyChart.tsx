import * as React from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { StageMetric } from '@/api/schema'
import { Card, CardContent, CardHeader } from '@/components/ui'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'

export interface TraceLatencyChartProps {
  stages: readonly StageMetric[]
}

export function TraceLatencyChart({ stages }: TraceLatencyChartProps): React.ReactElement {
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'

  const chartData = React.useMemo(
    () =>
      stages.map((stage) => ({
        name: stage.stage,
        p50: Number(stage.p50_latency_ms.toFixed(1)),
        p95: Number(stage.p95_latency_ms.toFixed(1)),
      })),
    [stages],
  )

  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold text-ink-primary">
          Pipeline Stage Latency — p50 &amp; p95 (ms)
        </h3>
      </CardHeader>
      <CardContent className="min-w-0">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={isDark ? 'rgba(224, 169, 109, 0.16)' : '#e4dcf0'}
              />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: isDark ? '#d1d5db' : '#474160' }} />
              <YAxis tick={{ fontSize: 11, fill: isDark ? '#d1d5db' : '#474160' }} />
              <Tooltip />
              <Bar
                dataKey="p50"
                name="p50 (ms)"
                fill={isDark ? '#e0a96d' : '#6d28d9'}
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="p95"
                name="p95 (ms)"
                fill={isDark ? '#f97316' : '#db2777'}
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
