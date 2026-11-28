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
import type { TraceRecord } from '@/api/schema'
import { Card, CardContent, CardHeader } from '@/components/ui'

export interface TraceLatencyChartProps {
  traces: readonly TraceRecord[]
}

export function TraceLatencyChart({ traces }: TraceLatencyChartProps): React.ReactElement {
  const chartData = React.useMemo(
    () =>
      traces.map((tr) => ({
        name: tr.trace_id.replace('fixture-', ''),
        latencyMs: tr.latency_ms,
        ttftMs: tr.ttft_ms ?? 0,
      })),
    [traces],
  )

  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold text-ink-primary">
          Request Latency &amp; TTFT (ms)
        </h3>
      </CardHeader>
      <CardContent className="min-w-0">
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e4dcf0" />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#474160' }} />
              <YAxis tick={{ fontSize: 11, fill: '#474160' }} />
              <Tooltip />
              <Bar dataKey="latencyMs" name="Total Latency (ms)" fill="#6d28d9" radius={[4, 4, 0, 0]} />
              <Bar dataKey="ttftMs" name="TTFT (ms)" fill="#db2777" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
