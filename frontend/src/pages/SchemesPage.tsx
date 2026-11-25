import * as React from 'react'
import { BookOpen, Info, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { ProfileCategory, SchemeSummary, SourceVerificationStatus } from '@/api/schema'
import { Badge, Button, EmptyState, Input, Reveal, Select, Skeleton } from '@/components/ui'
import { SchemeCard, useSchemesList } from '@/features/schemes'
import { useDebounce } from '@/hooks/useDebounce'
import { PROFILE_CATEGORIES } from '@/utils/constants'

const STATUS_OPTIONS: readonly SourceVerificationStatus[] = [
  'verified',
  'current_candidate',
  'review_required',
  'historical_review_required',
  'reference_only',
]

export default function SchemesPage(): React.ReactElement {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { data, isLoading, isError } = useSchemesList()

  const [searchTerm, setSearchTerm] = React.useState('')
  const [categoryFilter, setCategoryFilter] = React.useState<ProfileCategory | ''>('')
  const [statusFilter, setStatusFilter] = React.useState<SourceVerificationStatus | ''>('')
  const debouncedSearch = useDebounce(searchTerm, 200)

  const filteredSchemes = React.useMemo(() => {
    const items = data?.items ?? []
    const q = debouncedSearch.trim().toLowerCase()

    return items.filter((scheme) => {
      if (categoryFilter && !scheme.categories.includes(categoryFilter)) {
        return false
      }
      if (statusFilter && scheme.verification_status !== statusFilter) {
        return false
      }
      if (!q) return true
      return (
        scheme.scheme_name.toLowerCase().includes(q) ||
        scheme.authority.toLowerCase().includes(q) ||
        scheme.notes.toLowerCase().includes(q)
      )
    })
  }, [data?.items, debouncedSearch, categoryFilter, statusFilter])

  const handleCheckEligibility = (scheme: SchemeSummary) => {
    navigate(`/assistant?check=${encodeURIComponent(scheme.scheme_name)}`)
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-3 border-b border-border-subtle pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
              {t('schemes.title')}
            </h1>
            {data?.isMock && <Badge tone="accent">Official Manifest (data/sources.json)</Badge>}
          </div>
          <p className="text-sm text-ink-secondary sm:text-base">{t('schemes.subtitle')}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-bg-surface p-4 shadow-xs sm:grid-cols-12">
        <div className="relative sm:col-span-6">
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

        <div className="sm:col-span-3">
          <Select
            aria-label={t('schemes.allCategories')}
            value={categoryFilter}
            placeholder={t('schemes.allCategories')}
            options={PROFILE_CATEGORIES.map((c) => ({ value: c, label: c }))}
            onChange={(e) => setCategoryFilter(e.target.value as ProfileCategory | '')}
          />
        </div>

        <div className="sm:col-span-3">
          <Select
            aria-label={t('schemes.allStatuses')}
            value={statusFilter}
            placeholder={t('schemes.allStatuses')}
            options={STATUS_OPTIONS.map((status) => ({
              value: status,
              label: t(`schemes.statuses.${status}`),
            }))}
            onChange={(e) =>
              setStatusFilter(e.target.value as SourceVerificationStatus | '')
            }
          />
        </div>
      </div>

      {/* Verification policy reminder */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-accent-blueSoft/70 p-4 text-sm text-ink-secondary">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-blue" aria-hidden="true" />
        <p>
          Academic year context: <strong>2026-27</strong>. No document in the manifest is automatically approved for definitive eligibility decisions until amendments and state rules are verified.
        </p>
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
          icon={<BookOpen className="h-5 w-5" />}
          title="Unable to load schemes"
          description="The backend `/api/v1/schemes` endpoint is unavailable. Enable mock mode or verify the backend API."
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
                setCategoryFilter('')
                setStatusFilter('')
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredSchemes.map((scheme, idx) => (
            <Reveal key={scheme.scheme_id} delayMs={Math.min(idx * 65, 320)}>
              <SchemeCard scheme={scheme} onCheckEligibility={handleCheckEligibility} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  )
}
