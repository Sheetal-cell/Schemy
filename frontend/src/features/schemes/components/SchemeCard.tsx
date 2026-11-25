import * as React from 'react'
import { ArrowRight, CheckCircle2, ExternalLink, ShieldAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { SchemeSummary, SourceVerificationStatus } from '@/api/schema'
import { Badge, Button, Card, CardContent, CardFooter, CardHeader, type BadgeTone } from '@/components/ui'

export interface SchemeCardProps {
  scheme: SchemeSummary
  onCheckEligibility: (scheme: SchemeSummary) => void
}

const STATUS_BADGE_MAP: Record<SourceVerificationStatus, BadgeTone> = {
  verified: 'eligible',
  current_candidate: 'accent',
  review_required: 'needsInfo',
  historical_review_required: 'uncertain',
  reference_only: 'neutral',
}

export function SchemeCard({
  scheme,
  onCheckEligibility,
}: SchemeCardProps): React.ReactElement {
  const { t } = useTranslation()
  const tone = STATUS_BADGE_MAP[scheme.verification_status]

  return (
    <Card interactive className="group flex h-full flex-col">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone={tone}>
            {scheme.rules_verified ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            )}
            <span>{t(`schemes.statuses.${scheme.verification_status}`)}</span>
          </Badge>
          <div className="flex flex-wrap gap-1">
            {scheme.categories.map((cat) => (
              <Badge key={cat} tone="blue">
                {cat}
              </Badge>
            ))}
          </div>
        </div>
        <h3 className="mt-2 text-base font-semibold leading-snug text-ink-primary transition-colors group-hover:text-accent-primary">
          <Link to={`/schemes/${scheme.scheme_id}`}>{scheme.scheme_name}</Link>
        </h3>
        <p className="text-xs font-medium text-ink-muted">{scheme.authority}</p>
      </CardHeader>

      <CardContent className="flex-1 space-y-2.5 text-sm text-ink-secondary">
        {scheme.benefit_summary && <p className="leading-relaxed">{scheme.benefit_summary}</p>}
        <p className="text-xs text-ink-muted">{scheme.document_year_or_period}</p>
      </CardContent>

      <CardFooter className="flex-wrap">
        <div className="flex items-center gap-2.5">
          <Link to={`/schemes/${scheme.scheme_id}`}>
            <Button variant="outline" size="sm">
              {t('schemes.viewDetails')}
            </Button>
          </Link>
          <Button variant="primary" size="sm" onClick={() => onCheckEligibility(scheme)}>
            <span>{t('schemes.checkEligibility')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <a
          href={scheme.download_url}
          target="_blank"
          rel="noreferrer"
          aria-label={`Open official PDF for ${scheme.scheme_name}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
        >
          <span>PDF</span>
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </a>
      </CardFooter>
    </Card>
  )
}
