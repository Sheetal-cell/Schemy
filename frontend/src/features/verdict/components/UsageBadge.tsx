import * as React from 'react'
import { Cpu } from 'lucide-react'
import type { UsageInfo } from '@/api/schema'
import { formatLatency, formatUsd } from '@/utils/formatters'

export interface UsageBadgeProps {
  usage: UsageInfo
  traceId?: string
}

export function UsageBadge({ usage, traceId }: UsageBadgeProps): React.ReactElement {
  const totalTokens = usage.prompt_tokens + usage.completion_tokens

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-md border border-border-subtle bg-bg-subtle px-2.5 py-1 text-[11px] text-ink-muted">
      <Cpu className="h-3 w-3 text-ink-secondary" aria-hidden="true" />
      <span>{totalTokens} tokens</span>
      <span aria-hidden="true">·</span>
      <span>{formatLatency(usage.latency_ms)}</span>
      <span aria-hidden="true">·</span>
      <span>{formatUsd(usage.est_cost_usd)}</span>
      {traceId && (
        <>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[10px]">{traceId}</span>
        </>
      )}
    </div>
  )
}
