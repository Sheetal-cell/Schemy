import * as React from 'react'
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Citation, ConditionEvaluation, ConditionResultStatus } from '@/api/schema'
import { Badge, type BadgeTone } from '@/components/ui'
import { CitationChip } from '@/features/evidence'

export interface ConditionRowProps {
  condition: ConditionEvaluation
  citations?: Citation[]
}

const CONDITION_STYLE: Record<
  ConditionResultStatus,
  { tone: BadgeTone; Icon: React.ComponentType<{ className?: string }> }
> = {
  PASS: { tone: 'eligible', Icon: CheckCircle2 },
  FAIL: { tone: 'ineligible', Icon: XCircle },
  UNKNOWN: { tone: 'needsInfo', Icon: HelpCircle },
}

export function ConditionRow({ condition, citations = [] }: ConditionRowProps): React.ReactElement {
  const { t } = useTranslation()
  const { tone, Icon } = CONDITION_STYLE[condition.status]
  const linkedCitation =
    condition.source_citation_index !== undefined
      ? citations.find((c) => c.index === condition.source_citation_index)
      : undefined

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-border-subtle bg-bg-canvas/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone} className="shrink-0">
            <Icon className="h-3 w-3" aria-hidden="true" />
            <span>{t(`verdict.${condition.status}`)}</span>
          </Badge>
          <span className="text-xs font-medium text-ink-primary">{condition.label}</span>
        </div>
        <p className="text-xs text-ink-muted">
          {condition.expected_description}
          {condition.actual_value ? ` · ${condition.actual_value}` : ''}
        </p>
      </div>

      {linkedCitation && (
        <div className="shrink-0">
          <CitationChip citation={linkedCitation} />
        </div>
      )}
    </div>
  )
}
