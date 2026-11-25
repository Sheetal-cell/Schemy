import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertCircle, ExternalLink, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { fetchDocumentPage, getDocumentPdfUrl } from '@/api/documents/documentsApi'
import { Badge, Skeleton } from '@/components/ui'

export interface PdfPageViewerProps {
  documentId: string
  pageNumber: number
  sourceUrl: string
}

export function PdfPageViewer({
  documentId,
  pageNumber,
  sourceUrl,
}: PdfPageViewerProps): React.ReactElement {
  const { t } = useTranslation()
  const directPdfUrl = getDocumentPdfUrl(documentId)
  const [pdfLoadFailed, setPdfLoadFailed] = React.useState(false)

  React.useEffect(() => {
    setPdfLoadFailed(false)
  }, [documentId, pageNumber])

  const { data, isLoading, isError } = useQuery({
    queryKey: ['document-page', documentId, pageNumber],
    queryFn: ({ signal }) => fetchDocumentPage(documentId, pageNumber, signal),
    staleTime: 60_000,
  })

  const activePdfUrl = !pdfLoadFailed ? (data?.pdf_url ?? directPdfUrl) : null

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
          <FileText className="h-3.5 w-3.5 text-accent-blue" aria-hidden="true" />
          <span>{t('evidence.pdfViewerTitle')}</span>
        </div>
        {sourceUrl && (
          <a
            href={sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
          >
            {t('evidence.openOfficial')}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>

      {activePdfUrl ? (
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-subtle">
          <iframe
            title={`${documentId} page ${pageNumber}`}
            src={`${activePdfUrl}#page=${pageNumber}`}
            className="h-[340px] w-full bg-white"
            onError={() => setPdfLoadFailed(true)}
          />
        </div>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('evidence.pdfFallbackNotice')}</span>
          </div>

          {isLoading ? (
            <div className="space-y-2 py-2" aria-label={t('evidence.loadingPage')}>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
            </div>
          ) : isError || !data ? (
            <p className="text-xs text-ink-muted">
              Page text could not be loaded. Use the official document link above to view the original PDF.
            </p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>{t('evidence.pageLabel', { page: data.page_number })}</span>
                <Badge tone="neutral">{data.extraction_method}</Badge>
              </div>
              <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border-subtle bg-bg-surface p-3 font-sans text-xs leading-relaxed text-ink-secondary sg-scrollbar-thin">
                {data.page_text}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
