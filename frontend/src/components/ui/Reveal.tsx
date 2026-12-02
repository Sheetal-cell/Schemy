import * as React from 'react'
import { useScrollReveal } from '@/hooks/useScrollReveal'
import { cn } from '@/utils/cn'

export interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  delayMs?: number
  yOffset?: 'sm' | 'md' | 'lg'
}

const OFFSET_CLASS = {
  sm: 'translate-y-3',
  md: 'translate-y-6',
  lg: 'translate-y-8',
} as const

export function Reveal({
  delayMs = 0,
  yOffset = 'md',
  className,
  style,
  children,
  ...props
}: RevealProps): React.ReactElement {
  const { ref, isVisible } = useScrollReveal<HTMLDivElement>()

  return (
    <div
      ref={ref}
      style={{
        transitionDelay: isVisible ? `${delayMs}ms` : '0ms',
        ...style,
      }}
      className={cn(
        'transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform',
        isVisible
          ? 'opacity-100 translate-y-0 scale-100 blur-0'
          : `opacity-0 scale-[0.98] blur-[4px] ${OFFSET_CLASS[yOffset]}`,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
