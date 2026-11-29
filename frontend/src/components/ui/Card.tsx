import * as React from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { cn } from '@/utils/cn'

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevated?: boolean
  interactive?: boolean
  spotlight?: boolean
  tilt?: boolean
}

export function Card({
  className,
  elevated = false,
  interactive = false,
  spotlight,
  tilt = false,
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}: CardProps): React.ReactElement {
  const reducedMotion = useReducedMotion()
  const enableSpotlight = (spotlight ?? interactive) && !reducedMotion
  const enableTilt = tilt && !reducedMotion

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((enableSpotlight || enableTilt) && e.pointerType !== 'touch') {
      const el = e.currentTarget
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        const x = e.clientX - rect.left
        const y = e.clientY - rect.top
        if (enableSpotlight) {
          el.style.setProperty('--mouse-x', `${x}px`)
          el.style.setProperty('--mouse-y', `${y}px`)
        }
        if (enableTilt) {
          const px = x / rect.width - 0.5
          const py = y / rect.height - 0.5
          el.style.setProperty('--tilt-x', `${(-py * 4.5).toFixed(2)}deg`)
          el.style.setProperty('--tilt-y', `${(px * 4.5).toFixed(2)}deg`)
        }
      }
    }
    onPointerMove?.(e)
  }

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (enableTilt) {
      e.currentTarget.style.setProperty('--tilt-x', '0deg')
      e.currentTarget.style.setProperty('--tilt-y', '0deg')
    }
    onPointerLeave?.(e)
  }

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        elevated ? 'sg-card-elevated' : 'sg-card',
        interactive && 'sg-card-interactive',
        enableSpotlight && 'sg-card-spotlight',
        enableTilt && 'sg-card-tilt',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div className={cn('flex flex-col gap-1.5 p-6 pb-3', className)} {...props} />
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return <div className={cn('p-6 pt-0', className)} {...props} />
}

export function CardFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-t border-border-subtle px-6 py-4',
        className,
      )}
      {...props}
    />
  )
}
