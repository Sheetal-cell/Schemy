import * as React from 'react'
import { Quote } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui'

export interface EvidenceQuoteProps {
  pageNumber: number
  sectionTitle?: string | null
  sectionPath?: string[]
  quoteText?: string | null
}

export function EvidenceQuote({
  pageNumber,
  sectionTitle,
  sectionPath,
  quoteText,
}: EvidenceQuoteProps): React.ReactElement {
  const { t } = useTranslation()

  return (
    <div className="space-y-2.5 rounded-xl border border-border-subtle bg-bg-subtle/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
          <Quote className="h-3.5 w-3.5 text-accent-primary" aria-hidden="true" />
          {t('evidence.verbatimQuote')}
        </span>
        <Badge tone="blue">{t('evidence.pageLabel', { page: pageNumber })}</Badge>
      </div>
      {(sectionPath?.length || sectionTitle) && (
        <p className="text-xs font-medium text-ink-muted">
          {sectionPath?.length ? sectionPath.join(' › ') : sectionTitle}
        </p>
      )}
      {quoteText ? (
        <blockquote className="border-l-2 border-accent-primary pl-3 text-sm leading-relaxed text-ink-primary whitespace-pre-wrap">
          “{quoteText}”
        </blockquote>
      ) : (
        <p className="text-xs text-ink-muted">{t('evidence.noExcerptAvailable')}</p>
      )}
    </div>
  )
}
