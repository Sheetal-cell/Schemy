import * as React from 'react'
import { ShieldAlert } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { RefusalReason } from '@/api/schema'
import { Badge } from '@/components/ui'

export interface RefusalNoticeProps {
  reason?: RefusalReason
}

export function RefusalNotice({ reason }: RefusalNoticeProps): React.ReactElement {
  const { t } = useTranslation()

  const reasonKey = reason ? `verdict.refusalReasons.${reason}` : 'verdict.refusalReasons.LOW_CONFIDENCE'

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-status-ineligibleBorder bg-status-ineligibleBg/70 p-3.5 text-xs text-ink-primary"
    >
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-status-ineligible" aria-hidden="true" />
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">{t('verdict.refusalHeading')}</span>
          {reason && <Badge tone="ineligible">{reason}</Badge>}
        </div>
        <p className="text-ink-primary">{t(reasonKey)}</p>
      </div>
    </div>
  )
}
