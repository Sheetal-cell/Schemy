import * as React from 'react'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  FileText,
  RotateCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { getDocumentPdfUrl } from '@/api/documents/documentsApi'
import { normalizeApiError } from '@/api/errors'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Reveal, Skeleton } from '@/components/ui'
import { useSchemeDetail } from '@/features/schemes'

export default function SchemeDetailPage(): React.ReactElement {
  const { schemeId } = useParams<{ schemeId: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data: scheme, isLoading, isError, error, refetch } = useSchemeDetail(schemeId)

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (isError || !scheme) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-status-ineligible" />}
          title={t('schemes.detailErrorTitle')}
          description={
            isError ? normalizeApiError(error).message : t('schemes.detailNotFoundDesc')
          }
          action={
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => void refetch()}>
                <RotateCw className="h-4 w-4" />
                <span>{t('chat.retry')}</span>
              </Button>
              <Link to="/schemes">
                <Button variant="ghost">{t('schemes.backToSchemes')}</Button>
              </Link>
            </div>
          }
        />
      </div>
    )
  }

  const isVerified = scheme.review_status === 'verified'
  const localPdfHref = scheme.pdf_available ? getDocumentPdfUrl(scheme.source_id) : null
  const officialDownload = scheme.download_url || scheme.source_url

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div>
        <Link
          to="/schemes"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-accent-primary"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{t('schemes.backToSchemes')}</span>
        </Link>
      </div>

      <Reveal>
        <Card elevated className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={isVerified ? 'eligible' : 'needsInfo'}>
              {isVerified ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {t(`schemes.statuses.${scheme.review_status}`, {
                  defaultValue: scheme.review_status,
                })}
              </span>
            </Badge>
            {scheme.chunk_count > 0 && (
              <Badge tone="blue">{scheme.chunk_count} indexed chunks</Badge>
            )}
            {scheme.page_count > 0 && (
              <Badge tone="neutral">{scheme.page_count} pages</Badge>
            )}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {scheme.scheme_name}
            </h1>
            <p className="text-sm font-medium text-ink-secondary sm:text-base">
              {scheme.authority}
            </p>
            {scheme.document_year_or_period && (
              <p className="text-xs text-ink-muted sm:text-sm">
                {t('verdict.effectiveDate')}: {scheme.document_year_or_period}
              </p>
            )}
          </div>

          {scheme.notes && (
            <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
              {scheme.notes}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              variant="primary"
              size="lg"
              onClick={() =>
                navigate(`/assistant?check=${encodeURIComponent(scheme.scheme_name)}`)
              }
            >
              <span>{t('schemes.checkEligibility')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            {scheme.source_page_url && (
              <a href={scheme.source_page_url} target="_blank" rel="noreferrer">
                <Button variant="outline" size="lg">
                  <span>{t('verdict.officialSite')}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Button>
              </a>
            )}

            {localPdfHref ? (
              <a href={localPdfHref} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="lg">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>{t('schemes.openBackendPdf')}</span>
                </Button>
              </a>
            ) : officialDownload ? (
              <a href={officialDownload} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="lg">
                  <span>{t('schemes.openOfficialPdf')}</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Button>
              </a>
            ) : null}
          </div>
        </Card>
      </Reveal>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Reveal delayMs={80}>
          <Card interactive className="h-full">
            <CardHeader>
              <h2 className="text-base font-semibold text-ink-primary">
                {t('schemes.rulesSection')}
              </h2>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-ink-secondary">
              <p>{t('schemes.rulesPending')}</p>
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delayMs={150}>
          <Card interactive className="h-full">
            <CardHeader>
              <h2 className="text-base font-semibold text-ink-primary">
                {t('schemes.referencesSection')}
              </h2>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-ink-secondary">
              <p className="font-mono text-xs text-ink-muted">{scheme.filename}</p>
              {scheme.first_page && scheme.last_page && (
                <p className="text-xs text-ink-muted">
                  Indexed page span: {scheme.first_page} – {scheme.last_page}
                </p>
              )}
              {officialDownload && (
                <a
                  href={officialDownload}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-accent-blue hover:underline"
                >
                  <span>{t('schemes.openOfficialPdf')}</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </CardContent>
          </Card>
        </Reveal>
      </div>
    </div>
  )
}
