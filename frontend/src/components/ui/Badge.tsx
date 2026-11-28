import * as React from 'react'
import { cn } from '@/utils/cn'

export type BadgeTone =
  | 'neutral'
  | 'accent'
  | 'pink'
  | 'blue'
  | 'eligible'
  | 'ineligible'
  | 'needsInfo'
  | 'uncertain'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-bg-subtle text-ink-secondary border-border-subtle',
  accent: 'bg-accent-soft text-accent-primary border-purple-200',
  pink: 'bg-accent-pinkSoft text-accent-pink border-pink-200',
  blue: 'bg-accent-blueSoft text-accent-blue border-blue-200',
  eligible: 'bg-status-eligibleBg text-status-eligible border-status-eligibleBorder',
  ineligible: 'bg-status-ineligibleBg text-status-ineligible border-status-ineligibleBorder',
  needsInfo: 'bg-status-needsInfoBg text-status-needsInfo border-status-needsInfoBorder',
  uncertain: 'bg-status-uncertainBg text-status-uncertain border-status-uncertainBorder',
}

export function Badge({
  tone = 'neutral',
  className,
  children,
  ...props
}: BadgeProps): React.ReactElement {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight',
        TONE_CLASSES[tone],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  )
}
