import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { ExternalLink, FileSearch, Maximize2, Minimize2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { fetchCitationByChunkId } from '@/api/documents/documentsApi'
import { Badge, Button, EmptyState, Skeleton } from '@/components/ui'
import { useChatStore } from '@/store/chatStore'
import { useUiStore } from '@/store/uiStore'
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
  const evidenceExpanded = useUiStore((s) => s.evidenceExpanded)
  const toggleEvidenceExpanded = useUiStore((s) => s.toggleEvidenceExpanded)

  const chunkId = activeCitation?.source_chunk_id
  const { data: citationDetail, isLoading, isError } = useQuery({
    queryKey: ['citation', chunkId],
    queryFn: ({ signal }) => fetchCitationByChunkId(chunkId!, signal),
    enabled: Boolean(chunkId),
    retry: false,
    staleTime: 60_000,
  })

  const displayTitle =
    citationDetail?.scheme_name ||
    activeCitation?.scheme_name ||
    activeCitation?.title ||
    ''
  const displayAuthority = citationDetail?.authority || activeCitation?.authority
  const displayPage = citationDetail?.page_number ?? activeCitation?.page_number ?? 1
  const displayUrl =
    citationDetail?.source_url ||
    citationDetail?.source_page_url ||
    activeCitation?.source_url ||
    activeCitation?.url
  const displayQuote = citationDetail?.text || activeCitation?.text

  return (
    <div className="flex h-full flex-col">
          {!embeddedInDrawer && (
        <div className="flex items-center justify-between border-b border-border-subtle px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileSearch className="h-4 w-4 text-accent-blue" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-ink-primary">{t('evidence.title')}</h2>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleEvidenceExpanded}
              aria-pressed={evidenceExpanded}
              aria-label={evidenceExpanded ? t('evidence.collapsePanel') : t('evidence.expandPanel')}
              title={evidenceExpanded ? t('evidence.collapsePanel') : t('evidence.expandPanel')}
            >
              {evidenceExpanded ? (
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
            {onClose && (
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close evidence panel">
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {t('evidence.sourceDocument')}
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge tone="accent">{activeCitation.citation_id}</Badge>
                  {citationDetail?.review_status && (
                    <Badge tone="neutral">{citationDetail.review_status}</Badge>
                  )}
                </div>
              </div>

              <h3 className="text-sm font-semibold leading-snug text-ink-primary">
                {displayTitle}
              </h3>

              {displayAuthority && (
                <p className="text-xs text-ink-secondary">{displayAuthority}</p>
              )}

              {activeCitation.source_chunk_id && (
                <p className="font-mono text-[11px] text-ink-muted">
                  {activeCitation.source_chunk_id}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Badge tone="blue">{t('evidence.pageLabel', { page: displayPage })}</Badge>
                {displayUrl && (
                  <a
                    href={displayUrl}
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

            {isLoading ? (
              <div className="space-y-2 rounded-xl border border-border-subtle p-4">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : (
              <>
                {isError && !displayQuote && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    {t('evidence.citationLookupUnavailable')}
                  </p>
                )}
                <EvidenceQuote
                  pageNumber={displayPage}
                  sectionTitle={citationDetail?.section_title}
                  sectionPath={citationDetail?.section_path}
                  quoteText={displayQuote}
                />
              </>
            )}

            <PdfPageViewer
              sourceId={citationDetail?.source_id || activeCitation.source_id}
              pdfUrl={citationDetail?.pdf_url || activeCitation.pdf_url}
              pageNumber={displayPage}
              sourceUrl={citationDetail?.source_url || activeCitation.source_url}
              sourcePageUrl={citationDetail?.source_page_url}
              excerptText={displayQuote}
            />
          </div>
        )}
      </div>
    </div>
  )
}
