import { prefersReducedMotion } from '@/lib/prefersReducedMotion'

/**
 * A quiet period out of view before an entrance is allowed to play again.
 * Shorter absences — a quick scroll-by, a rubber-band bounce — keep the
 * section settled instead of replaying a reveal the visitor never left.
 */
export const REVEAL_RESET_DELAY = 2400
export const REVEAL_ROOT_MARGIN = '0px 0px -6% 0px'
export const REVEAL_THRESHOLD = 0.05

export interface RevealOptions {
  /** Time fully out of view before the target re-arms. */
  resetDelay?: number
  /** Fraction of the viewport used to decide whether the target loads settled. */
  mountThreshold?: number
  /** Only measure visibility inside this root margin. */
  rootMargin?: string
  /** How much of the target must be visible before it reveals. */
  threshold?: number
  /** Reveal once. The target never re-arms after its first entrance. */
  once?: boolean
  /** Lets a component opt out without mounting an observer. */
  enabled?: boolean
}

export function canObserve() {
  return (
    typeof window !== 'undefined' && !prefersReducedMotion() && typeof IntersectionObserver !== 'undefined'
  )
}

export function isInView(element: HTMLElement, mountThreshold: number) {
  const rect = element.getBoundingClientRect()
  return rect.top < window.innerHeight * mountThreshold && rect.bottom > 0
}

/**
 * A conservative "is any part of this element on screen?" check.
 *
 * Observer state can be stale after a tab switch, a layout change or a node
 * replacement. Before hiding a target for a replay, the DOM is the authority:
 * content that still occupies the viewport must never be armed.
 */
export function isOnScreen(element: HTMLElement) {
  const rect = element.getBoundingClientRect()
  return rect.top < window.innerHeight && rect.bottom > 0
}
