import * as React from 'react'
import { cn } from '@/utils/cn'

export interface TooltipProps {
  content: string
  children: React.ReactElement
  className?: string
}

export function Tooltip({ content, children, className }: TooltipProps): React.ReactElement {
  const [open, setOpen] = React.useState(false)
  const tooltipId = React.useId()

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {React.cloneElement(children, {
        'aria-describedby': open ? tooltipId : undefined,
      })}
      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 w-max max-w-xs -translate-x-1/2 rounded-md bg-ink-primary px-2.5 py-1 text-xs font-medium text-white shadow-md"
        >
          {content}
        </span>
      )}
    </span>
  )
}
