import * as React from 'react'
import { ChevronDown } from 'lucide-react'
import { cn } from '@/utils/cn'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  options: readonly (SelectOption | string)[]
  placeholder?: string
  hint?: string
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, options, placeholder, hint, id, ...props }, ref) => {
    const generatedId = React.useId()
    const selectId = id ?? generatedId
    const normalizedOptions = React.useMemo<SelectOption[]>(
      () =>
        options.map((opt) =>
          typeof opt === 'string' ? { value: opt, label: opt } : opt,
        ),
      [options],
    )

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-xs font-medium text-ink-secondary">
            {label}
          </label>
        )}
        <div className="relative">
          <select
            id={selectId}
            ref={ref}
            className={cn(
              'h-9 w-full appearance-none rounded-md border border-border-strong bg-bg-surface pl-3 pr-8 text-sm text-ink-primary',
              'transition-colors focus:border-accent-primary focus:outline-none focus:ring-2 focus:ring-indigo-500/15',
              className,
            )}
            {...props}
          >
            {placeholder && (
              <option value="" className="bg-bg-surface text-ink-primary">
                {placeholder}
              </option>
            )}
            {normalizedOptions.map((opt) => (
              <option
                key={opt.value}
                value={opt.value}
                className="bg-bg-surface text-ink-primary"
              >
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
          />
        </div>
        {hint && <p className="text-xs text-ink-muted">{hint}</p>}
      </div>
    )
  },
)

Select.displayName = 'Select'
