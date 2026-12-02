import * as React from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'

interface WebParticle {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  colorIdx: 0 | 1 | 2
}

const LIGHT_COLORS = [
  'rgba(109, 40, 217, 0.28)',
  'rgba(219, 39, 119, 0.24)',
  'rgba(37, 99, 235, 0.25)',
] as const

const DARK_COLORS = [
  'rgba(129, 140, 248, 0.56)',
  'rgba(165, 180, 252, 0.48)',
  'rgba(96, 165, 250, 0.52)',
] as const

/** Interactive floating web-node constellation strictly in the background layer (`z-0`). */
export function InteractiveParticleWeb(): React.ReactElement | null {
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const reducedMotion = useReducedMotion()
  const themeMode = useUiStore((s) => s.themeMode)
  const resolvedTheme = resolveThemeMode(themeMode)

  React.useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || typeof window === 'undefined') return

    let ctx: CanvasRenderingContext2D | null = null
    try {
      ctx = canvas.getContext('2d')
    } catch {
      ctx = null
    }
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    const count = Math.min(58, Math.max(24, Math.floor((width * height) / 26_000)))
    const particles: WebParticle[] = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.55,
      vy: (Math.random() - 0.5) * 0.55,
      radius: 1.8 + (idx % 3) * 0.85,
      colorIdx: (idx % 3) as 0 | 1 | 2,
    }))

    const pointer = {
      x: width * 0.5,
      y: height * 0.35,
      active: false,
    }

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      pointer.x = e.clientX
      pointer.y = e.clientY
      pointer.active = true
    }

    const onPointerLeave = () => {
      pointer.active = false
    }

    const colors = resolvedTheme === 'dark' ? DARK_COLORS : LIGHT_COLORS
    const linkRgb = resolvedTheme === 'dark' ? '129, 140, 248' : '124, 58, 237'
    const mouseLinkRgb = resolvedTheme === 'dark' ? '165, 180, 252' : '219, 39, 119'

    const drawFrame = (stepPhysics: boolean) => {
      if (!ctx) return
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]

        if (stepPhysics) {
          if (pointer.active) {
            const dx = pointer.x - p.x
            const dy = pointer.y - p.y
            const distSq = dx * dx + dy * dy
            if (distSq > 1 && distSq < 210 * 210) {
              const dist = Math.sqrt(distSq)
              if (dist < 85) {
                // Smooth elastic gentle push away right under the pointer + slight orbital swirl
                const push = ((85 - dist) / 85) * 0.12
                p.vx -= (dx / dist) * push + (dy / dist) * 0.025
                p.vy -= (dy / dist) * push - (dx / dist) * 0.025
              } else {
                // Soft attraction toward mouse web radius
                const pull = ((210 - dist) / 210) * 0.018
                p.vx += (dx / dist) * pull
                p.vy += (dy / dist) * pull
              }
            }
          }

          // Gentle damping + minimum ambient drift
          p.vx *= 0.992
          p.vy *= 0.992
          if (Math.hypot(p.vx, p.vy) < 0.16) {
            p.vx += (Math.random() - 0.5) * 0.04
            p.vy += (Math.random() - 0.5) * 0.04
          }

          const speed = Math.hypot(p.vx, p.vy)
          if (speed > 1.75) {
            p.vx = (p.vx / speed) * 1.75
            p.vy = (p.vy / speed) * 1.75
          }

          p.x += p.vx
          p.y += p.vy

          if (p.x < -16) p.x = width + 16
          if (p.x > width + 16) p.x = -16
          if (p.y < -16) p.y = height + 16
          if (p.y > height + 16) p.y = -16
        }

        // Draw web edges between nearby nodes
        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j]
          const dx = p.x - q.x
          const dy = p.y - q.y
          const dist = Math.hypot(dx, dy)
          if (dist < 138) {
            const alpha = (1 - dist / 138) * (resolvedTheme === 'dark' ? 0.28 : 0.09)
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(q.x, q.y)
            ctx.strokeStyle = `rgba(${linkRgb}, ${alpha.toFixed(3)})`
            ctx.lineWidth = 1
            ctx.stroke()
          }
        }

        // Draw interactive web links from mouse pointer to nearby nodes
        if (pointer.active && !reducedMotion) {
          const mdx = p.x - pointer.x
          const mdy = p.y - pointer.y
          const mDist = Math.hypot(mdx, mdy)
          if (mDist < 175) {
            const mAlpha = (1 - mDist / 175) * (resolvedTheme === 'dark' ? 0.42 : 0.16)
            ctx.beginPath()
            ctx.moveTo(pointer.x, pointer.y)
            ctx.lineTo(p.x, p.y)
            ctx.strokeStyle = `rgba(${mouseLinkRgb}, ${mAlpha.toFixed(3)})`
            ctx.lineWidth = 1.15
            ctx.stroke()
          }
        }

        // Draw subtle outer halo + solid core ball
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius * 2.1, 0, Math.PI * 2)
        ctx.fillStyle =
          resolvedTheme === 'dark' ? 'rgba(129, 140, 248, 0.08)' : 'rgba(139, 92, 246, 0.035)'
        ctx.fill()

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fillStyle = colors[p.colorIdx]
        ctx.fill()
      }
    }

    if (reducedMotion) {
      drawFrame(false)
      window.addEventListener('resize', resize)
      return () => window.removeEventListener('resize', resize)
    }

    let rafId = 0
    const animate = () => {
      if (!document.hidden) {
        drawFrame(true)
      }
      rafId = window.requestAnimationFrame(animate)
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerleave', onPointerLeave)
    rafId = window.requestAnimationFrame(animate)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [reducedMotion, resolvedTheme])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  )
}
