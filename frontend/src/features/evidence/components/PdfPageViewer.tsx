import * as React from 'react'
import { AlertCircle, ExternalLink, FileText } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { API_BASE_URL } from '@/utils/constants'

export interface PdfPageViewerProps {
  sourceId?: string
  pdfUrl?: string | null
  pageNumber: number
  sourceUrl?: string | null
  sourcePageUrl?: string | null
  excerptText?: string | null
}

function resolvePdfHref(pdfUrl?: string | null, sourceId?: string): string | null {
  if (pdfUrl) {
    if (pdfUrl.startsWith('http://') || pdfUrl.startsWith('https://')) {
      return pdfUrl
    }
    if (pdfUrl.startsWith('/api/v1') && API_BASE_URL.startsWith('http')) {
      return `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}${pdfUrl}`
    }
    return pdfUrl
  }
  if (sourceId) {
    const base = API_BASE_URL.replace(/\/+$/, '')
    return `${base}/documents/${encodeURIComponent(sourceId)}/pdf`
  }
  return null
}

export function PdfPageViewer({
  sourceId,
  pdfUrl,
  pageNumber,
  sourceUrl,
  sourcePageUrl,
  excerptText,
}: PdfPageViewerProps): React.ReactElement {
  const { t } = useTranslation()
  const [pdfAvailable, setPdfAvailable] = React.useState<boolean | null>(null)
  const resolvedPdfUrl = resolvePdfHref(pdfUrl, sourceId)
  const officialLink = sourceUrl || sourcePageUrl

  React.useEffect(() => {
    if (!resolvedPdfUrl) {
      setPdfAvailable(false)
      return
    }
    const controller = new AbortController()
    setPdfAvailable(null)

    fetch(resolvedPdfUrl, {
      method: 'GET',
      headers: { Range: 'bytes=0-0' },
      credentials: 'include',
      signal: controller.signal,
    })
      .then((res) => {
        void res.body?.cancel()
        setPdfAvailable(res.ok)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setPdfAvailable(false)
        }
      })

    return () => controller.abort()
  }, [resolvedPdfUrl])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-secondary">
          <FileText className="h-3.5 w-3.5 text-accent-blue" aria-hidden="true" />
          <span>{t('evidence.pdfViewerTitle')}</span>
        </div>
        {officialLink && (
          <a
            href={officialLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-accent-blue hover:underline"
          >
            {t('evidence.openOfficial')}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </div>

      {pdfAvailable && resolvedPdfUrl ? (
        <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-subtle">
          <iframe
            title={`PDF document page ${pageNumber}`}
            src={`${resolvedPdfUrl}#page=${pageNumber}`}
            className="h-[360px] w-full bg-white"
          />
        </div>
      ) : (
        <div className="space-y-2.5 rounded-xl border border-border-subtle bg-bg-canvas p-3.5">
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {pdfAvailable === null
                ? t('evidence.checkingPdf')
                : t('evidence.pdfUnavailableNotice')}
            </span>
          </div>

          {excerptText && (
            <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-lg border border-border-subtle bg-bg-surface p-3 font-sans text-xs leading-relaxed text-ink-secondary sg-scrollbar-thin">
              {excerptText}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
