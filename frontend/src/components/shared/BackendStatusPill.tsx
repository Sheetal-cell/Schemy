import * as React from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchHealth } from '@/api/healthApi'
import { Badge, Tooltip } from '@/components/ui'

export function BackendStatusPill(): React.ReactElement {
  const { t } = useTranslation()

  const { data, isLoading, isError } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  })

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
    <Tooltip
      content={`API: ${data.status} · DB: ${data.db}${data.mock_mode ? ' · Backend mock_mode=true' : ''}`}
    >
      <Badge tone="eligible" className="cursor-default whitespace-nowrap">
        <span className="h-1.5 w-1.5 rounded-full bg-status-eligible" aria-hidden="true" />
        <span>{t('app.backendOnline')}</span>
      </Badge>
    </Tooltip>
  )
}
