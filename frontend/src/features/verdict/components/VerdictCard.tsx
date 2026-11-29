import * as React from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileCheck,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Citation, VerdictItem, VerdictStatus } from '@/api/schema'
import { Badge, Card, type BadgeTone } from '@/components/ui'
import { CitationChip } from '@/features/evidence'
import { cn } from '@/utils/cn'
import { ConditionRow } from './ConditionRow'

export interface VerdictCardProps {
  verdict: VerdictItem
  citations?: Citation[]
}

const STATUS_META: Record<
  VerdictStatus,
  {
    tone: BadgeTone
    borderClass: string
    Icon: React.ComponentType<{ className?: string }>
  }
> = {
  ELIGIBLE: {
    tone: 'eligible',
    borderClass: 'border-status-eligibleBorder',
    Icon: CheckCircle2,
  },
  NOT_ELIGIBLE: {
    tone: 'ineligible',
    borderClass: 'border-status-ineligibleBorder',
    Icon: XCircle,
  },
  NEEDS_INFO: {
    tone: 'needsInfo',
    borderClass: 'border-status-needsInfoBorder',
    Icon: HelpCircle,
  },
  UNCERTAIN: {
    tone: 'uncertain',
    borderClass: 'border-status-uncertainBorder',
    Icon: AlertTriangle,
  },
}

export function VerdictCard({ verdict, citations = [] }: VerdictCardProps): React.ReactElement {
  const { t } = useTranslation()
  const { tone, borderClass, Icon } = STATUS_META[verdict.status]
  const matchedCitations = citations.filter((c) => verdict.citation_indices.includes(c.index))

  return (
    <Card className={cn('overflow-hidden border p-4 sm:p-5 space-y-4', borderClass)}>
      {/* Header row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={tone}>
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(`verdict.${verdict.status}`)}</span>
            </Badge>
            <Badge tone={verdict.rules_verified ? 'eligible' : 'needsInfo'}>
              {verdict.rules_verified ? (
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              )}
              <span>
                {verdict.rules_verified ? t('verdict.rulesVerified') : t('verdict.rulesUnverified')}
              </span>
            </Badge>
          </div>
          <h3 className="text-sm font-semibold text-ink-primary sm:text-base">
            {verdict.scheme_name}
          </h3>
          <p className="text-xs text-ink-muted">{verdict.authority}</p>
        </div>

        {verdict.official_url && (
          <a
            href={verdict.official_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border-strong bg-bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-bg-subtle"
          >
            <span>{t('verdict.officialSite')}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>

      {/* Effective date */}
      {verdict.effective_date && (
        <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
          <Calendar className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
          <span className="font-medium">{t('verdict.effectiveDate')}:</span>
          <span>{verdict.effective_date}</span>
        </div>
      )}

      {/* Condition evaluations */}
      {verdict.conditions.length > 0 && (
        <div className="space-y-2">
          {verdict.conditions.map((condition) => (
            <ConditionRow key={condition.id} condition={condition} citations={citations} />
          ))}
        </div>
      )}

      {/* Near-miss / verification explanation */}
      {verdict.near_miss_explanation && (
        <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs leading-relaxed text-amber-950">
          <p className="font-semibold">{t('verdict.nearMiss')}</p>
          <p className="mt-1">{verdict.near_miss_explanation}</p>
        </div>
      )}

      {/* Required documents */}
      {verdict.required_documents.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
            <FileCheck className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
            <span>{t('verdict.requiredDocs')}</span>
          </div>
          <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            {verdict.required_documents.map((doc) => (
              <li key={doc} className="flex items-start gap-1.5 text-xs text-ink-secondary">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-ink-muted" aria-hidden="true" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Supporting citations */}
      {matchedCitations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            {t('verdict.supportingCitations')}:
          </span>
          {matchedCitations.map((cit) => (
            <CitationChip key={cit.citation_id} citation={cit} />
          ))}
        </div>
      )}
    </Card>
  )
}
