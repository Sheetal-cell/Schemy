import * as React from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'

/** Subtle ambient radial glow tracking desktop pointer behind canvas content. */
export function AmbientCursorAura(): React.ReactElement | null {
  const reducedMotion = useReducedMotion()
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'
  const auraRef = React.useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = React.useState(false)

  React.useEffect(() => {
    if (reducedMotion || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      setEnabled(false)
      return
    }
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setEnabled(finePointer.matches)
    sync()
    finePointer.addEventListener('change', sync)
    return () => finePointer.removeEventListener('change', sync)
  }, [reducedMotion])

  React.useEffect(() => {
    if (!enabled) return
    let targetX = window.innerWidth * 0.5
    let targetY = window.innerHeight * 0.3
    let currentX = targetX
    let currentY = targetY
    let rafId = 0

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX
      targetY = e.clientY
    }

    const tick = () => {
      currentX += (targetX - currentX) * 0.14
      currentY += (targetY - currentY) * 0.14
      if (auraRef.current) {
        auraRef.current.style.transform = `translate3d(${currentX - 240}px, ${currentY - 240}px, 0)`
      }
      rafId = window.requestAnimationFrame(tick)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.removeEventListener('pointermove', onMove)
      window.cancelAnimationFrame(rafId)
    }
  }, [enabled])

  if (!enabled) return null

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        ref={auraRef}
        className={`h-[480px] w-[480px] rounded-full blur-3xl transition-opacity duration-500 ${
          isDark ? 'opacity-60' : 'opacity-25'
        }`}
        style={{
          background: isDark
            ? 'radial-gradient(circle, rgba(99, 102, 241, 0.13) 0%, rgba(148, 163, 184, 0.06) 44%, transparent 72%)'
            : 'radial-gradient(circle, rgba(168, 85, 247, 0.14) 0%, rgba(236, 72, 153, 0.08) 42%, transparent 72%)',
        }}
      />
    </div>
  )
}
