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
import type { EvalRunSummary } from '@/api/schema'
import { Card, CardContent, CardHeader, EmptyState } from '@/components/ui'
import { BarChart3 } from 'lucide-react'

export interface EvalMetricsChartProps {
  run: EvalRunSummary
}

export function EvalMetricsChart({ run }: EvalMetricsChartProps): React.ReactElement {
  const data = React.useMemo(() => {
    const rows = [
      { metric: 'Recall@5', value: run.recall_at_5 },
      { metric: 'MRR', value: run.mrr },
      { metric: 'Verdict Acc', value: run.verdict_accuracy },
      { metric: 'Extraction Acc', value: run.extraction_accuracy },
      { metric: 'Refusal Recall', value: run.refusal_recall },
      { metric: 'Injection Block', value: run.injection_block_rate },
    ]
    return rows.filter((r): r is { metric: string; value: number } => r.value !== null)
  }, [run])

  if (data.length === 0) {
    return (
      <EmptyState
        icon={<BarChart3 className="h-5 w-5" />}
        title="No baseline chart metrics recorded yet"
        description="Run `python eval/run_eval.py` once retrieval and rule evaluation pipelines are integrated to plot benchmark metrics."
      />
    )
  }

  return (
    <Card>
      <CardHeader>
        <h3 className="text-sm font-semibold text-ink-primary">Benchmark Scores (0–100%)</h3>
      </CardHeader>
      <CardContent className="min-w-0">
        <div className="h-60 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data.map((d) => ({ metric: d.metric, score: Math.round(d.value * 100) }))}
              margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e4dcf0" />
              <XAxis dataKey="metric" tick={{ fontSize: 11, fill: '#474160' }} />
              <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#474160' }} />
              <Tooltip />
              <Bar dataKey="score" name="Score (%)" fill="#6d28d9" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  )
}
