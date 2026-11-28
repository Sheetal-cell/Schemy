import * as React from 'react'
import { useReducedMotion } from './useReducedMotion'

export interface UseScrollRevealOptions {
  threshold?: number
  rootMargin?: string
  once?: boolean
}

export function useScrollReveal<T extends HTMLElement = HTMLDivElement>(
  options: UseScrollRevealOptions = {},
): { ref: React.RefObject<T>; isVisible: boolean } {
  const { threshold = 0.05, rootMargin = '0px 0px 40px 0px', once = true } = options
  const ref = React.useRef<T>(null)
  const reducedMotion = useReducedMotion()
  const [isVisible, setIsVisible] = React.useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return true
    }
    return false
  })

  React.useEffect(() => {
    if (reducedMotion) {
      setIsVisible(true)
      return
    }
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsVisible(true)
            if (once) {
              observer.disconnect()
            }
          } else if (!once) {
            setIsVisible(false)
          }
        }
      },
      { threshold, rootMargin },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [threshold, rootMargin, once, reducedMotion])

  return { ref, isVisible }
}
