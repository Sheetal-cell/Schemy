import * as React from 'react'
import { AlertCircle, BookOpen, FileSearch, Info, RotateCw, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { normalizeApiError } from '@/api/errors'
import type { DocumentSummary } from '@/api/schema'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  Input,
  Reveal,
  Select,
  Skeleton,
} from '@/components/ui'
import { VoiceInputButton } from '@/components/shared/VoiceInputButton'
import { SchemeCard, useRetrievalSearch, useSchemesCatalog, useSchemesList } from '@/features/schemes'
import { useDebounce } from '@/hooks/useDebounce'
import { useChatStore } from '@/store/chatStore'
import { useUiStore } from '@/store/uiStore'
import { IS_NO_LLM_DEMO } from '@/utils/constants'

const STATUS_OPTIONS = [
  'verified',
  'current_candidate',
  'review_required',
  'historical_review_required',
  'reference_only',
] as const

export default function SchemesPage(): React.ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const language = useUiStore((s) => s.language)
  const { data: items, isLoading, isError, error, refetch } = useSchemesList()
  const { data: catalogSchemes } = useSchemesCatalog(language)
  const retrievalMutation = useRetrievalSearch()
  const setActiveCitation = useChatStore((s) => s.setActiveCitation)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)

  const catalogById = React.useMemo(() => {
    const map = new Map<string, NonNullable<typeof catalogSchemes>[number]>()
    for (const s of catalogSchemes ?? []) {
      map.set(s.scheme_id, s)
    }
    return map
  }, [catalogSchemes])

  const [searchTerm, setSearchTerm] = React.useState('')
  const [statusFilter, setStatusFilter] = React.useState<string>('')
  const [passageQuery, setPassageQuery] = React.useState('')
  const [filterVoiceError, setFilterVoiceError] = React.useState<string | null>(null)
  const [passageVoiceError, setPassageVoiceError] = React.useState<string | null>(null)
  const debouncedSearch = useDebounce(searchTerm, 200)

  const filteredSchemes = React.useMemo(() => {
    const list = items ?? []
    const q = debouncedSearch.trim().toLowerCase()

    return list.filter((scheme) => {
      if (statusFilter && scheme.review_status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        scheme.scheme_name.toLowerCase().includes(q) ||
        scheme.authority.toLowerCase().includes(q) ||
        (scheme.document_year_or_period ?? '').toLowerCase().includes(q)
      )
    })
  }, [items, debouncedSearch, statusFilter])

  const handleCheckEligibility = (scheme: DocumentSummary) => {
    const hasCatalogEntry = catalogById.has(scheme.source_id)
    if (hasCatalogEntry) {
      navigate(
        `/assistant?evaluate=${encodeURIComponent(scheme.source_id)}&name=${encodeURIComponent(scheme.scheme_name)}`,
      )
    } else if (IS_NO_LLM_DEMO) {
      navigate('/assistant')
    } else {
      navigate(`/assistant?check=${encodeURIComponent(scheme.scheme_name)}`)
    }
  }

  const handlePassageSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!passageQuery.trim()) return
    // Match backend `rerank_candidate_k = 4` so all returned hits receive rerank scores.
    retrievalMutation.mutate({ query: passageQuery.trim(), top_k: 4, candidate_k: 50 })
  }

  const errorMessage = isError ? normalizeApiError(error).message : null
  const retrievalError = retrievalMutation.isError
    ? normalizeApiError(retrievalMutation.error).message
    : null

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-3 border-b border-border-subtle pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            {t('schemes.title')}
          </h1>
          <p className="text-sm text-ink-secondary sm:text-base">{t('schemes.subtitle')}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-bg-surface p-4 shadow-xs sm:grid-cols-12">
        <div className="flex items-center gap-2 sm:col-span-8">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              aria-label={t('schemes.searchPlaceholder')}
              placeholder={t('schemes.searchPlaceholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9"
            />
          </div>
          <VoiceInputButton
            ariaLabel={`${t('voice.start')} — ${t('schemes.title')}`}
            onTranscript={(spoken) => setSearchTerm(spoken)}
            onErrorChange={setFilterVoiceError}
          />
        </div>

        <div className="sm:col-span-4">
          <Select
            aria-label={t('schemes.allStatuses')}
            value={statusFilter}
            placeholder={t('schemes.allStatuses')}
            options={STATUS_OPTIONS.map((status) => ({
              value: status,
              label: t(`schemes.statuses.${status}`),
            }))}
            onChange={(e) => setStatusFilter(e.target.value)}
          />
        </div>
        {filterVoiceError && (
          <p role="alert" className="text-xs text-status-ineligible sm:col-span-12">
            {filterVoiceError}
          </p>
        )}
      </div>

      {/* Hybrid Document Passage Search (`POST /api/v1/retrieval/search`) */}
      <Card className="p-2">
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <FileSearch className="h-4 w-4 text-accent-primary" aria-hidden="true" />
              <span>{t('schemes.passageSearchTitle')}</span>
            </h2>
            <Badge tone="neutral">EN / हिन्दी</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={handlePassageSearch} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="flex flex-1 items-center gap-2">
              <div className="flex-1">
                <Input
                  aria-label={t('schemes.passageSearchPlaceholder')}
                  placeholder={t('schemes.passageSearchPlaceholder')}
                  value={passageQuery}
                  onChange={(e) => setPassageQuery(e.target.value)}
                />
              </div>
              <VoiceInputButton
                ariaLabel={`${t('voice.start')} — ${t('schemes.passageSearchTitle')}`}
                disabled={retrievalMutation.isPending}
                onTranscript={(spoken) => setPassageQuery(spoken)}
                onErrorChange={setPassageVoiceError}
                onFinalTranscript={(spoken) => {
                  const trimmed = spoken.trim()
                  if (trimmed) {
                    setPassageQuery(trimmed)
                    retrievalMutation.mutate({ query: trimmed, top_k: 4, candidate_k: 50 })
                  }
                }}
              />
            </div>
            <Button
              type="submit"
              variant="secondary"
              disabled={!passageQuery.trim()}
              isLoading={retrievalMutation.isPending}
            >
              {t('schemes.passageSearchButton')}
            </Button>
          </form>

          {passageVoiceError && (
            <p role="alert" className="text-xs text-status-ineligible">
              {passageVoiceError}
            </p>
          )}

          {retrievalError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-status-ineligibleBorder bg-status-ineligibleBg p-3 text-xs text-status-ineligible"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{retrievalError}</span>
            </div>
          )}

          {retrievalMutation.data && (
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span>
                  {t('schemes.passageResultsCount', {
                    count: retrievalMutation.data.results.length,
                  })}
                </span>
                <Badge
                  tone={
                    retrievalMutation.data.retrieval_method === 'bm25+pgvector+rrf+rerank'
                      ? 'eligible'
                      : 'needsInfo'
                  }
                  title={`retrieval_method: ${retrievalMutation.data.retrieval_method}`}
                >
                  {retrievalMutation.data.retrieval_method === 'bm25+pgvector+rrf+rerank'
                    ? t('schemes.passageMethodReranked')
                    : t('schemes.passageMethodFallback')}
                </Badge>
              </div>
              {retrievalMutation.data.results.length === 0 ? (
                <p className="text-xs text-ink-muted">{t('schemes.passageNoResults')}</p>
              ) : (
                retrievalMutation.data.results.map((hit, idx) => (
                  <button
                    key={hit.chunk_id}
                    type="button"
                    onClick={() => {
                      setActiveCitation({
                        citation_id: `c${idx + 1}`,
                        index: idx + 1,
                        source_chunk_id: hit.chunk_id,
                        source_id: hit.source_id,
                        title: hit.scheme_name,
                        scheme_name: hit.scheme_name,
                        authority: hit.authority,
                        page_number: hit.page_number,
                        source_url: hit.source_url ?? undefined,
                        url: hit.source_url ?? hit.source_page_url ?? undefined,
                        text: hit.text,
                      })
                      setEvidenceOpen(true)
                    }}
                    className="w-full rounded-xl border border-border-subtle bg-bg-canvas p-3 text-left transition-colors hover:border-accent-primary/40 hover:bg-bg-subtle/60"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="text-xs font-semibold text-ink-primary">
                          {hit.scheme_name}
                        </span>
                        {hit.section_title && (
                          <span className="truncate text-[11px] text-ink-muted">
                            · {hit.section_title}
                          </span>
                        )}
                      </div>
                      <Badge tone="blue">Page {hit.page_number}</Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-secondary">{hit.text}</p>
                  </button>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Verification policy reminder */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-blueSoft/70 p-4 text-sm text-ink-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-blue" aria-hidden="true" />
        <p>{t('schemes.verificationNotice')}</p>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="space-y-3 rounded-xl border border-border-subtle bg-bg-surface p-6">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-6 w-5/6" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-9 w-1/2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-status-ineligible" />}
          title={t('schemes.loadErrorTitle')}
          description={errorMessage || t('schemes.loadErrorDesc')}
          action={
            <Button variant="outline" onClick={() => void refetch()}>
              <RotateCw className="h-4 w-4" />
              <span>{t('chat.retry')}</span>
            </Button>
          }
        />
      ) : filteredSchemes.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title={t('schemes.emptyTitle')}
          description={t('schemes.emptyDescription')}
          action={
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('')
              }}
            >
              {t('schemes.resetFilters')}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredSchemes.map((scheme, idx) => (
            <Reveal key={scheme.source_id} delayMs={Math.min(idx * 65, 320)}>
              <SchemeCard
                scheme={scheme}
                catalogMeta={catalogById.get(scheme.source_id)}
                onCheckEligibility={handleCheckEligibility}
              />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  )
}
