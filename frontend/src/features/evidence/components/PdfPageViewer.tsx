import * as React from 'react'
import { AlertCircle, ExternalLink, FileText, Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { useUiStore } from '@/store/uiStore'
import { API_BASE_URL } from '@/utils/constants'

export interface PdfPageViewerProps {
  sourceId?: string
  pdfUrl?: string | null
  pageNumber: number
  sourceUrl?: string | null
  sourcePageUrl?: string | null
  excerptText?: string | null
}

const ZOOM_STEPS = [75, 100, 125, 150, 200] as const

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
  const [zoomIndex, setZoomIndex] = React.useState(1) // Default 100%
  const [tallViewer, setTallViewer] = React.useState(false)
  const evidenceExpanded = useUiStore((s) => s.evidenceExpanded)
  const resolvedPdfUrl = resolvePdfHref(pdfUrl, sourceId)
  const officialLink = sourceUrl || sourcePageUrl
  const zoomPercent = ZOOM_STEPS[zoomIndex]
  const pageTabUrl = resolvedPdfUrl ? `${resolvedPdfUrl}#page=${pageNumber}` : null
  const iframeUrl = resolvedPdfUrl ? `${resolvedPdfUrl}#page=${pageNumber}&zoom=${zoomPercent}` : null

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

  const heightClass = tallViewer || evidenceExpanded ? 'h-[540px]' : 'h-[360px]'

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

      {pdfAvailable && iframeUrl ? (
        <div className="space-y-2">
          {/* Compact PDF Viewer Toolbar: Zoom + Height + Open Exact Page in Tab */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg-surface px-2.5 py-1.5 text-xs">
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={zoomIndex === 0}
                onClick={() => setZoomIndex((idx) => Math.max(0, idx - 1))}
                aria-label={t('evidence.zoomOut')}
                title={t('evidence.zoomOut')}
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <span className="min-w-[3rem] text-center font-mono text-[11px] font-medium text-ink-secondary">
                {zoomPercent}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                disabled={zoomIndex === ZOOM_STEPS.length - 1}
                onClick={() => setZoomIndex((idx) => Math.min(ZOOM_STEPS.length - 1, idx + 1))}
                aria-label={t('evidence.zoomIn')}
                title={t('evidence.zoomIn')}
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setTallViewer((v) => !v)}
                aria-pressed={tallViewer}
                aria-label={tallViewer ? t('evidence.compactView') : t('evidence.tallerView')}
                title={tallViewer ? t('evidence.compactView') : t('evidence.tallerView')}
              >
                {tallViewer ? (
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </Button>
            </div>

            {pageTabUrl && (
              <a
                href={pageTabUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-accent-blue hover:bg-bg-subtle"
              >
                <span>{t('evidence.openPdfPageTab', { page: pageNumber })}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="overflow-hidden rounded-xl border border-border-subtle bg-bg-subtle">
            <iframe
              key={iframeUrl}
              title={`PDF document page ${pageNumber}`}
              src={iframeUrl}
              className={`w-full bg-white transition-[height] duration-200 ${heightClass}`}
            />
          </div>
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
