import * as React from 'react'
import { ExternalLink, FileSearch, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge, Button, EmptyState } from '@/components/ui'
import { useChatStore } from '@/store/chatStore'
import { EvidenceQuote } from './EvidenceQuote'
import { PdfPageViewer } from './PdfPageViewer'

export interface EvidencePanelProps {
  onClose?: () => void
  embeddedInDrawer?: boolean
}

export function EvidencePanel({
  onClose,
  embeddedInDrawer = false,
}: EvidencePanelProps): React.ReactElement {
  const { t } = useTranslation()
  const activeCitation = useChatStore((s) => s.activeCitation)

  return (
    <div className="flex h-full flex-col">
      {!embeddedInDrawer && (
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-accent-blue" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink-primary">{t('evidence.title')}</h2>
          </div>
          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close evidence panel">
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sg-scrollbar-thin">
        {!activeCitation ? (
          <EmptyState
            icon={<FileSearch className="h-5 w-5" />}
            title={t('evidence.emptyTitle')}
            description={t('evidence.emptyDescription')}
            className="mt-4"
          />
        ) : (
          <div className="space-y-4 sg-animate-fade-up">
            <div className="space-y-2 rounded-xl border border-border-subtle bg-bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {t('evidence.sourceDocument')}
                </span>
                <Badge tone="accent">[{activeCitation.index}]</Badge>
              </div>
              <h3 className="text-sm font-semibold leading-snug text-ink-primary">
                {activeCitation.document_title}
              </h3>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge tone="blue">
                  {t('evidence.pageLabel', { page: activeCitation.page_number })}
                </Badge>
                {activeCitation.source_url && (
                  <a
                    href={activeCitation.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
                  >
                    {t('evidence.openOfficial')}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>

            <EvidenceQuote citation={activeCitation} />

            <PdfPageViewer
              documentId={activeCitation.document_id}
              pageNumber={activeCitation.page_number}
              sourceUrl={activeCitation.source_url}
            />
          </div>
        )}
      </div>
    </div>
  )
}
