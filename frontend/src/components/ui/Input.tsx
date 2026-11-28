import * as React from 'react'
import { cn } from '@/utils/cn'

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  hint?: string
  error?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, hint, error, id, ...props }, ref) => {
    const generatedId = React.useId()
    const inputId = id ?? generatedId

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-xs font-medium text-ink-secondary">
            {label}
          </label>
        )}
        <input
          id={inputId}
          ref={ref}
          aria-invalid={error ? 'true' : undefined}
          className={cn(
            'h-9 w-full rounded-md border bg-bg-surface px-3 text-sm text-ink-primary placeholder:text-ink-muted',
            'transition-colors focus:border-accent-primary focus:outline-none focus:ring-2 focus:ring-indigo-500/15',
            error ? 'border-status-ineligible' : 'border-border-strong',
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs text-status-ineligible">{error}</p>
        ) : hint ? (
          <p className="text-xs text-ink-muted">{hint}</p>
        ) : null}
      </div>
    )
  },
)

Input.displayName = 'Input'
