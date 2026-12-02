import * as React from 'react'
import { cn } from '@/utils/cn'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function Skeleton({ className, ...props }: SkeletonProps): React.ReactElement {
  return (
    <div
      aria-hidden="true"
      className={cn('sg-skeleton-shimmer rounded-md', className)}
      {...props}
    />
  )
}
