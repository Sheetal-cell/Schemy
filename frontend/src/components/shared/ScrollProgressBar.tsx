import * as React from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'

export interface ScrollProgressBarProps {
  /** Optional scrollable container ref (e.g. AppShell main); defaults to window scroll */
  scrollContainerRef?: React.RefObject<HTMLElement>
}

export function ScrollProgressBar({
  scrollContainerRef,
}: ScrollProgressBarProps): React.ReactElement {
  const [progress, setProgress] = React.useState(0)
  const reducedMotion = useReducedMotion()

  React.useEffect(() => {
    const target = scrollContainerRef?.current
    let rafId = 0

    const update = () => {
      rafId = 0
      if (target) {
        const max = target.scrollHeight - target.clientHeight
        setProgress(max > 0 ? Math.min(1, Math.max(0, target.scrollTop / max)) : 0)
      } else {
        const doc = document.documentElement
        const max = doc.scrollHeight - window.innerHeight
        setProgress(max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0)
      }
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(update)
    }

    update()
    const scrollTarget: EventTarget = target ?? window
    scrollTarget.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll, { passive: true })

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      scrollTarget.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [scrollContainerRef])

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] bg-transparent"
    >
      <div
        className="h-full origin-left sg-brand-gradient"
        style={{
          transform: `scaleX(${progress})`,
          transition: reducedMotion ? 'none' : 'transform 80ms linear',
          opacity: progress > 0.005 ? 1 : 0,
        }}
      />
    </div>
  )
}
