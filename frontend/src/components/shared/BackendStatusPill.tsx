import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchHealth } from '@/api/healthApi'
import { Badge, Tooltip } from '@/components/ui'
import { IS_MOCK_MODE } from '@/utils/constants'

export function BackendStatusPill(): React.ReactElement {
  const { t } = useTranslation()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

  if (IS_MOCK_MODE) {
    const backendLabel = data?.status === 'ok' ? t('app.backendOnline') : t('app.mockBadge')
    return (
      <Tooltip content="Frontend is running in deterministic fixture mock mode (VITE_MOCK_MODE=true).">
        <Badge tone="accent" className="cursor-default whitespace-nowrap">
          <span className="h-1.5 w-1.5 rounded-full bg-accent-primary" aria-hidden="true" />
          <span className="hidden sm:inline">{t('app.mockBadge')}</span>
          <span className="sm:hidden">Mock</span>
          {data?.status === 'ok' && (
            <span className="hidden text-ink-muted md:inline">· {backendLabel}</span>
          )}
        </Badge>
      </Tooltip>
    )
  }

  if (isLoading) {
    return (
      <Badge tone="neutral" className="whitespace-nowrap">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink-muted" aria-hidden="true" />
        <span>{t('app.backendChecking')}</span>
      </Badge>
    )
  }

  if (isError || !data || data.status !== 'ok') {
    return (
      <Badge tone="ineligible" className="whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-status-ineligible" aria-hidden="true" />
        <span>{t('app.backendOffline')}</span>
      </Badge>
    )
  }

  return (
    <Badge tone="eligible" className="whitespace-nowrap">
      <span className="h-1.5 w-1.5 rounded-full bg-status-eligible" aria-hidden="true" />
      <span>{t('app.backendOnline')}</span>
    </Badge>
  )
}
