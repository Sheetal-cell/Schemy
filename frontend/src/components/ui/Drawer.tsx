import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Button } from './Button'

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  side?: 'left' | 'right'
  widthClassName?: string
  children: React.ReactNode
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  side = 'right',
  widthClassName = 'max-w-lg',
  children,
}: DrawerProps): React.ReactElement | null {
  const titleId = React.useId()

  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div
        className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px] sg-animate-fade-in"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          'relative z-10 flex h-full w-full flex-col bg-bg-surface shadow-lg',
          widthClassName,
          side === 'right' ? 'ml-auto border-l border-border-subtle' : 'mr-auto border-r border-border-subtle',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-5 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="truncate text-base font-semibold text-ink-primary">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-ink-muted">{subtitle}</p>}
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close panel">
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sg-scrollbar-thin">{children}</div>
      </aside>
    </div>
  )
}
