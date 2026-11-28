import * as React from 'react'
import { ArrowLeft, ArrowRight, ExternalLink, FileText, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, CardContent, CardHeader, EmptyState, Reveal, Skeleton } from '@/components/ui'
import { useSchemeDetail } from '@/features/schemes'

export default function SchemeDetailPage(): React.ReactElement {
  const { schemeId } = useParams<{ schemeId: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useSchemeDetail(schemeId)

  if (isLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-6 sm:px-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  if (isError || !data?.detail) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6">
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="Scheme not found"
          description="We could not locate this scheme in the current catalog."
          action={
            <Link to="/schemes">
              <Button variant="outline">{t('schemes.backToSchemes')}</Button>
            </Link>
          }
        />
      </div>
    )
  }

  const scheme = data.detail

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
            <Badge tone={scheme.rules_verified ? 'eligible' : 'needsInfo'}>
              {scheme.rules_verified ? (
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{t(`schemes.statuses.${scheme.verification_status}`)}</span>
            </Badge>
            {scheme.categories.map((cat) => (
              <Badge key={cat} tone="blue">
                {cat}
              </Badge>
            ))}
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {scheme.scheme_name}
            </h1>
            <p className="text-sm font-medium text-ink-secondary sm:text-base">
              {scheme.authority}
            </p>
            {scheme.effective_date && (
              <p className="text-xs text-ink-muted sm:text-sm">
                {t('verdict.effectiveDate')}: {scheme.effective_date}
              </p>
            )}
          </div>

          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
            {scheme.description}
          </p>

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
            <a href={scheme.source_page} target="_blank" rel="noreferrer">
              <Button variant="outline" size="lg">
                <span>{t('verdict.officialSite')}</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            </a>
            <a href={scheme.download_url} target="_blank" rel="noreferrer">
              <Button variant="secondary" size="lg">
                <span>Official PDF</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            </a>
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
              {scheme.eligibility_rules.length > 0 ? (
                <ul className="space-y-2.5">
                  {scheme.eligibility_rules.map((rule) => (
                    <li key={rule.id} className="rounded-xl border border-border-subtle p-3">
                      <p className="font-medium text-ink-primary">{rule.description}</p>
                      {rule.source_page && (
                        <p className="mt-1 text-xs text-ink-muted">
                          Source page {rule.source_page}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p>{t('schemes.rulesPending')}</p>
              )}
            </CardContent>
          </Card>
        </Reveal>

        <Reveal delayMs={150}>
          <Card interactive className="h-full">
            <CardHeader>
              <h2 className="text-base font-semibold text-ink-primary">
                {t('schemes.documentsSection')}
              </h2>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-ink-secondary">
              <ul className="space-y-2">
                {scheme.required_documents.map((doc) => (
                  <li key={doc} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent-primary" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>

              <div className="border-t border-border-subtle pt-4">
                <p className="font-semibold text-ink-primary">{t('schemes.referencesSection')}</p>
                <ul className="mt-2 space-y-1.5">
                  {scheme.document_references.map((ref) => (
                    <li key={ref.document_id}>
                      <a
                        href={ref.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-accent-blue hover:underline"
                      >
                        <span>{ref.title}</span>
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        </Reveal>
      </div>
    </div>
  )
}
