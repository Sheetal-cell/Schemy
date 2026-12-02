import * as React from 'react'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { cn } from '@/utils/cn'

export interface TypewriterTextProps {
  text: string
  /**
   * 'viewport': Types on initial appear and replays whenever re-entering the viewport (e.g., scrolling back up).
   * 'hover': Remains completely visible normally; replays a fast typing animation whenever `triggerKey` increments.
   */
  mode?: 'viewport' | 'hover'
  /** Incrementing counter used by 'hover' mode (e.g., on card mouse enter). */
  triggerKey?: number
  speedMs?: number
  /** When true, hovering the text gently scatters letters in playful antigravity angles/directions. */
  scatterOnHover?: boolean
  className?: string
  cursorClassName?: string
}

function splitGraphemes(value: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = (
      Intl as unknown as {
        Segmenter: new (
          locale?: string,
          opts?: { granularity: 'grapheme' },
        ) => { segment: (input: string) => Iterable<{ segment: string }> }
      }
    ).Segmenter
    const segmenter = new SegmenterCtor(undefined, { granularity: 'grapheme' })
    return Array.from(segmenter.segment(value), (part) => part.segment)
  }
  return Array.from(value)
}

function getScatterVector(index: number): {
  x: number
  y: number
  rotate: number
  accent: boolean
} {
  const seed = Math.sin(index * 12.9898 + 78.233) * 43758.5453
  const randA = seed - Math.floor(seed)
  const seedB = Math.sin(index * 93.9898 + 19.133) * 24634.6345
  const randB = seedB - Math.floor(seedB)

  const liftPattern = index % 5
  const y =
    liftPattern === 0
      ? -18 - randA * 10
      : liftPattern === 1
        ? 10 + randA * 8
        : liftPattern === 2
          ? -10 - randA * 12
          : liftPattern === 3
            ? 6 + randA * 9
            : -22 - randA * 8
  const x = (randB - 0.5) * 14
  const rotate = (randA - 0.5) * 34
  const accent = index % 4 === 0

  return { x, y, rotate, accent }
}

export function TypewriterText({
  text,
  mode = 'viewport',
  triggerKey = 0,
  speedMs = 34,
  scatterOnHover = false,
  className,
  cursorClassName,
}: TypewriterTextProps): React.ReactElement {
  const reducedMotion = useReducedMotion()
  const containerRef = React.useRef<HTMLSpanElement>(null)
  const wasOutRef = React.useRef(false)
  const prevTextRef = React.useRef(text)
  const prevTriggerRef = React.useRef(triggerKey)

  const graphemes = React.useMemo(() => splitGraphemes(text), [text])
  const [visibleCount, setVisibleCount] = React.useState<number>(() =>
    reducedMotion || mode === 'hover' ? graphemes.length : 0,
  )
  const [isTyping, setIsTyping] = React.useState<boolean>(() => !reducedMotion && mode === 'viewport')
  const [scatterMounted, setScatterMounted] = React.useState(false)
  const [scatterActive, setScatterActive] = React.useState(false)
  const leaveTimerRef = React.useRef<number | null>(null)
  const rafTimerRef = React.useRef<number | null>(null)

  const startTyping = React.useCallback(() => {
    if (reducedMotion || !graphemes.length) {
      setVisibleCount(graphemes.length)
      setIsTyping(false)
      return
    }
    setVisibleCount(0)
    setIsTyping(true)
  }, [graphemes.length, reducedMotion])

  React.useEffect(() => {
    return () => {
      if (leaveTimerRef.current !== null) window.clearTimeout(leaveTimerRef.current)
      if (rafTimerRef.current !== null) window.cancelAnimationFrame(rafTimerRef.current)
    }
  }, [])

  // Replay when `text` changes (e.g., language switch) in viewport mode, or reset cleanly in hover mode
  React.useEffect(() => {
    if (prevTextRef.current === text) return
    prevTextRef.current = text
    setScatterActive(false)
    setScatterMounted(false)
    if (mode === 'viewport') {
      startTyping()
    } else {
      setVisibleCount(graphemes.length)
      setIsTyping(false)
    }
  }, [graphemes.length, mode, startTyping, text])

  // Viewport observer: replay when scrolling back into view from bottom/away
  React.useEffect(() => {
    if (mode !== 'viewport') return
    if (reducedMotion) {
      setVisibleCount(graphemes.length)
      setIsTyping(false)
      return
    }
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisibleCount(graphemes.length)
      setIsTyping(false)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            wasOutRef.current = true
          } else if (wasOutRef.current) {
            wasOutRef.current = false
            startTyping()
          }
        }
      },
      { threshold: 0.25 },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [graphemes.length, mode, reducedMotion, startTyping])

  // Hover mode: replay fast typing whenever `triggerKey` increments
  React.useEffect(() => {
    if (mode !== 'hover') return
    if (triggerKey === prevTriggerRef.current) return
    prevTriggerRef.current = triggerKey
    if (triggerKey > 0) {
      startTyping()
    }
  }, [mode, startTyping, triggerKey])

  // Typing step interval
  React.useEffect(() => {
    if (!isTyping || reducedMotion) return
    if (visibleCount >= graphemes.length) {
      setIsTyping(false)
      return
    }
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) => Math.min(graphemes.length, prev + 1))
    }, speedMs)

    return () => window.clearTimeout(timer)
  }, [graphemes.length, isTyping, reducedMotion, speedMs, visibleCount])

  const activelyTyping = !reducedMotion && isTyping && visibleCount < graphemes.length
  const shownSlice = graphemes.slice(0, visibleCount).join('')

  const handleMouseEnter = () => {
    if (!scatterOnHover || reducedMotion || activelyTyping) return
    if (leaveTimerRef.current !== null) {
      window.clearTimeout(leaveTimerRef.current)
      leaveTimerRef.current = null
    }
    if (rafTimerRef.current !== null) {
      window.cancelAnimationFrame(rafTimerRef.current)
    }
    setScatterMounted(true)
    rafTimerRef.current = window.requestAnimationFrame(() => {
      rafTimerRef.current = window.requestAnimationFrame(() => {
        setScatterActive(true)
      })
    })
  }

  const handleMouseLeave = () => {
    if (!scatterOnHover) return
    if (rafTimerRef.current !== null) {
      window.cancelAnimationFrame(rafTimerRef.current)
      rafTimerRef.current = null
    }
    setScatterActive(false)
    leaveTimerRef.current = window.setTimeout(() => {
      setScatterMounted(false)
    }, 520)
  }

  const words = React.useMemo(() => {
    const parts: Array<{ word: string; startIndex: number }> = []
    let cursor = 0
    for (const token of text.split(' ')) {
      parts.push({ word: token, startIndex: cursor })
      cursor += splitGraphemes(token).length + 1
    }
    return parts
  }, [text])

  const showScatterLayer = scatterOnHover && scatterMounted && !activelyTyping && !reducedMotion

  return (
    <span
      ref={containerRef}
      aria-label={activelyTyping ? text : undefined}
      onMouseEnter={scatterOnHover ? handleMouseEnter : undefined}
      onMouseLeave={scatterOnHover ? handleMouseLeave : undefined}
      className={cn(
        'relative inline-block w-full align-top',
        scatterOnHover && 'cursor-default select-none',
        className,
      )}
    >
      {/* Single clean text node so screen readers & tests always find exact heading text */}
      <span
        aria-hidden={activelyTyping || showScatterLayer || undefined}
        className={activelyTyping || showScatterLayer ? 'invisible select-none' : undefined}
      >
        {text}
      </span>

      {activelyTyping && (
        <span aria-hidden="true" className="absolute inset-0">
          {shownSlice}
          <span
            className={cn(
              'ml-0.5 inline-block h-[0.9em] w-[2.5px] translate-y-[0.08em] animate-pulse rounded-full bg-accent-pink',
              cursorClassName,
            )}
          />
        </span>
      )}

      {showScatterLayer && (
        <span aria-hidden="true" className="absolute inset-0">
          {words.map(({ word, startIndex }, wordIdx) => (
            <React.Fragment key={`${wordIdx}-${word}`}>
              {wordIdx > 0 && ' '}
              <span className="inline-block whitespace-nowrap">
                {splitGraphemes(word).map((char, charIdx) => {
                  const globalIdx = startIndex + charIdx
                  const vec = getScatterVector(globalIdx)
                  return (
                    <span
                      key={globalIdx}
                      style={{
                        transform: scatterActive
                          ? `translate3d(${vec.x.toFixed(1)}px, ${vec.y.toFixed(1)}px, 0) rotate(${vec.rotate.toFixed(1)}deg)`
                          : 'translate3d(0, 0, 0) rotate(0deg)',
                        transitionDelay: scatterActive
                          ? `${(globalIdx % 6) * 14}ms`
                          : `${(globalIdx % 4) * 10}ms`,
                      }}
                      className={cn(
                        'inline-block transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
                        scatterActive && vec.accent && 'text-accent-pink',
                      )}
                    >
                      {char}
                    </span>
                  )
                })}
              </span>
            </React.Fragment>
          ))}
        </span>
      )}
    </span>
  )
}
