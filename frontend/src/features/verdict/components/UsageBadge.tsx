import * as React from 'react'
import { Cpu } from 'lucide-react'
import type { UsageStats } from '@/api/schema'
import { formatLatency, formatUsd } from '@/utils/formatters'

export interface UsageBadgeProps {
  usage?: UsageStats
  traceId?: string
}

export function UsageBadge({ usage, traceId }: UsageBadgeProps): React.ReactElement | null {
  const totalTokens = usage ? usage.prompt_tokens + usage.completion_tokens : 0
  const hasUsage = Boolean(
    usage &&
      (totalTokens > 0 || usage.latency_ms > 0 || usage.ttft_ms > 0 || usage.est_cost_usd > 0),
  )

  if (!hasUsage && !traceId) {
    return null
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-border-subtle bg-bg-subtle px-2.5 py-1 text-[11px] text-ink-muted">
      <Cpu className="h-3 w-3 text-ink-secondary" aria-hidden="true" />
      {hasUsage && usage && (
        <>
          <span>{totalTokens} tokens</span>
          {usage.latency_ms > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatLatency(usage.latency_ms)}</span>
            </>
          )}
          {usage.ttft_ms > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>TTFT {formatLatency(usage.ttft_ms)}</span>
            </>
          )}
          {usage.est_cost_usd > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatUsd(usage.est_cost_usd)}</span>
            </>
          )}
        </>
      )}
      {traceId && (
        <>
          {hasUsage && <span aria-hidden="true">·</span>}
          <span className="font-mono text-[10px]">{traceId}</span>
        </>
      )}
    </div>
  )
}
