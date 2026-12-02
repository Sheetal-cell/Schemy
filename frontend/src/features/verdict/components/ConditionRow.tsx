import * as React from 'react'
import { CheckCircle2, HelpCircle, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { BackendConditionResult, ConditionResultStatus } from '@/api/schema'
import { Badge, type BadgeTone } from '@/components/ui'
import { CitationChip } from '@/features/evidence'
import type { NormalizedCitation } from '@/store/chatStore'

export interface ConditionRowProps {
  condition: BackendConditionResult
  citations?: NormalizedCitation[]
}

const CONDITION_STYLE: Record<
  ConditionResultStatus,
  {
    tone: BadgeTone
    barClass: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  PASS: { tone: 'eligible', barClass: 'border-l-status-eligible', Icon: CheckCircle2 },
  FAIL: { tone: 'ineligible', barClass: 'border-l-status-ineligible', Icon: XCircle },
  UNKNOWN: { tone: 'needsInfo', barClass: 'border-l-status-needsInfo', Icon: HelpCircle },
}

export function ConditionRow({ condition, citations = [] }: ConditionRowProps): React.ReactElement {
  const { t, i18n } = useTranslation()
  const { tone, barClass, Icon } = CONDITION_STYLE[condition.status]

  const labelKey = `csssRules.${condition.condition_id}.label`
  const descKey = `csssRules.${condition.condition_id}.description`
  const translatedLabel = i18n.exists(labelKey)
    ? t(labelKey)
    : condition.label || condition.condition_id.replace(/_/g, ' ')
  const translatedDescription = i18n.exists(descKey) ? t(descKey) : null

  const linkedCitation = React.useMemo(() => {
    if (condition.citation_id) {
      const byCid = citations.find((c) => c.citation_id === condition.citation_id)
      if (byCid) return byCid
    }
    if (condition.source_chunk_id) {
      const byChunk = citations.find((c) => c.source_chunk_id === condition.source_chunk_id)
      if (byChunk) return byChunk

      const [sourceIdPart, pagePart] = condition.source_chunk_id.split(':')
      const parsedPage = pagePart?.startsWith('p') ? Number.parseInt(pagePart.slice(1), 10) : 1
      return {
        citation_id: condition.citation_id || condition.source_chunk_id,
        index: 1,
        source_chunk_id: condition.source_chunk_id,
        source_id: sourceIdPart || undefined,
        title: t('schemes.inspectCitation'),
        scheme_name: translatedLabel,
        page_number: Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1,
      } satisfies NormalizedCitation
    }
    return undefined
  }, [citations, condition.citation_id, condition.source_chunk_id, t, translatedLabel])

  const formattedUserValue =
    condition.user_value === null || condition.user_value === undefined
      ? null
      : typeof condition.user_value === 'boolean'
        ? condition.user_value
          ? t('profile.options.yes')
          : t('profile.options.no')
        : String(condition.user_value)

  return (
    <div
      className={`flex flex-col gap-2 rounded-xl border border-border-subtle border-l-[3px] bg-bg-canvas/75 px-3.5 py-3 transition-colors duration-150 hover:bg-bg-subtle/60 sm:flex-row sm:items-center sm:justify-between ${barClass}`}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={tone} className="shrink-0">
            <Icon className="h-3 w-3" aria-hidden="true" />
            <span>{t(`verdict.${condition.status}`)}</span>
          </Badge>
          <span className="text-sm font-medium text-ink-primary">{translatedLabel}</span>
        </div>

        {translatedDescription && (
          <p className="text-xs text-ink-secondary">{translatedDescription}</p>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-muted">
          {condition.required && (
            <span>
              {t('verdict.requiredLabel')}: <strong className="font-medium text-ink-secondary">{condition.required}</strong>
            </span>
          )}
          {formattedUserValue !== null && (
            <span>
              {t('verdict.yourValueLabel')}: <strong className="font-medium text-ink-secondary">{formattedUserValue}</strong>
            </span>
          )}
          {condition.margin !== null && condition.margin !== undefined && (
            <span className="text-status-ineligible">
              {t('verdict.differenceLabel')}: {condition.margin.toLocaleString('en-IN')}
            </span>
          )}
        </div>
      </div>

      {linkedCitation ? (
        <div className="shrink-0">
          <CitationChip citation={linkedCitation} />
        </div>
      ) : condition.source_chunk_id ? (
        <Badge tone="neutral" className="shrink-0 font-mono text-[11px]">
          {condition.source_chunk_id}
        </Badge>
      ) : null}
    </div>
  )
}
