import * as React from 'react'
import { ArrowRight, CheckCircle2, ExternalLink, FileText, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { DocumentSummary, SchemeSummary } from '@/api/schema'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  TypewriterText,
  type BadgeTone,
} from '@/components/ui'

export interface SchemeCardProps {
  scheme: DocumentSummary
  catalogMeta?: SchemeSummary
  onCheckEligibility: (scheme: DocumentSummary) => void
}

const STATUS_BADGE_MAP: Record<string, BadgeTone> = {
  verified: 'eligible',
  current_candidate: 'accent',
  review_required: 'needsInfo',
  historical_review_required: 'uncertain',
  reference_only: 'neutral',
}

export function SchemeCard({
  scheme,
  catalogMeta,
  onCheckEligibility,
}: SchemeCardProps): React.ReactElement {
  const { t } = useTranslation()
  const [hoverSeq, setHoverSeq] = React.useState(0)
  const tone = STATUS_BADGE_MAP[scheme.review_status] ?? 'neutral'
  const statusLabelKey = `schemes.statuses.${scheme.review_status}`
  const externalLink = scheme.source_url || scheme.source_page_url

  return (
    <Card
      interactive
      spotlight
      tilt
      onMouseEnter={() => setHoverSeq((n) => n + 1)}
      className="group flex h-full flex-col"
    >
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone={tone}>
            {scheme.review_status === 'verified' ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{t(statusLabelKey, { defaultValue: scheme.review_status })}</span>
          </Badge>

          <div className="flex flex-wrap gap-1.5">
            {catalogMeta && (
              <Badge tone={catalogMeta.rules_verified ? 'eligible' : 'needsInfo'}>
                {catalogMeta.rules_verified
                  ? t('verdict.rulesVerified')
                  : t('verdict.rulesUnverified')}
              </Badge>
            )}
            {catalogMeta?.may_be_outdated && (
              <Badge tone="uncertain">{t('schemes.outdatedBadge')}</Badge>
            )}
            {scheme.chunk_count > 0 && (
              <Badge tone="blue">{scheme.chunk_count} chunks</Badge>
            )}
            {scheme.pdf_available && (
              <Badge tone="eligible">
                <FileText className="h-3 w-3" aria-hidden="true" />
                <span>PDF</span>
              </Badge>
            )}
          </div>
        </div>

        <h3 className="mt-2 text-base font-semibold leading-snug text-ink-primary transition-colors group-hover:text-accent-primary">
          <Link to={`/schemes/${scheme.source_id}`}>
            <TypewriterText mode="hover" speedMs={15} triggerKey={hoverSeq} text={scheme.scheme_name} />
          </Link>
        </h3>
        <p className="text-xs font-medium text-ink-muted">{scheme.authority}</p>
      </CardHeader>

      <CardContent className="flex-1 space-y-2 text-sm text-ink-secondary">
        {scheme.document_year_or_period && (
          <p className="text-xs text-ink-secondary">{scheme.document_year_or_period}</p>
        )}
        {scheme.page_count > 0 && (
          <p className="text-xs text-ink-muted">
            {scheme.page_count} indexed pages
            {scheme.first_page && scheme.last_page
              ? ` (p.${scheme.first_page}–${scheme.last_page})`
              : ''}
          </p>
        )}
      </CardContent>

      <CardFooter className="flex-wrap">
        <div className="flex items-center gap-2.5">
          <Link to={`/schemes/${scheme.source_id}`}>
            <Button variant="outline" size="sm">
              {t('schemes.viewDetails')}
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => onCheckEligibility(scheme)}>
            <span>{t('schemes.checkEligibility')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        {externalLink && (
          <a
            href={externalLink}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open official source for ${scheme.scheme_name}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
          >
            <span>{t('verdict.officialSite')}</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </CardFooter>
    </Card>
  )
}
