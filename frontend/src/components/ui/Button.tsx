import * as React from 'react'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  silent?: boolean
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'sg-pinky-purple sg-btn-shine text-white hover:opacity-95 shadow-sm border border-transparent hover:shadow-md',
  secondary:
    'bg-bg-subtle text-ink-primary hover:bg-bg-muted border border-border-subtle',
  outline:
    'bg-bg-surface text-ink-primary hover:bg-bg-subtle border border-border-strong shadow-xs',
  ghost:
    'bg-transparent text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary border border-transparent',
  danger:
    'bg-status-ineligibleBg text-status-ineligible hover:brightness-95 border border-status-ineligibleBorder',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs rounded-md gap-1.5',
  md: 'h-9 px-4 text-sm rounded-md gap-2',
  lg: 'h-11 px-5 text-sm rounded-lg gap-2',
  icon: 'h-9 w-9 p-0 rounded-md justify-center',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      silent = false,
      disabled,
      children,
      type = 'button',
      onClick,
      ...props
    },
    ref,
  ) => {
    const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!silent && !disabled && !isLoading) {
        playUiSound('click')
      }
      onClick?.(e)
    }

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        onClick={handleClick}
        className={cn(
          'inline-flex items-center justify-center font-medium transition-all duration-150 select-none',
          'disabled:opacity-50 disabled:pointer-events-none active:scale-[0.985]',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className,
        )}
        {...props}
      >
        {isLoading && (
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </button>
    )
  },
)

Button.displayName = 'Button'
