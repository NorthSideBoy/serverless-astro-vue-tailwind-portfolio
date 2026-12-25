/**
 * Static reveal controller for the server-rendered sections.
 *
 * Static Astro sections and server-rendered Vue sections paint without
 * hydration. Their entrances still belong to the authored motion system:
 * this script owns the same arming / quiet-absence cycle as useRevealCycle,
 * without hydrating the sections themselves.
 *
 * Hydrated islands keep their Vue composables; every target inside an
 * `<astro-island>` is ignored here so the two systems never fight.
 */

import { canObserve, isOnScreen, REVEAL_RESET_DELAY as RESET_DELAY, REVEAL_ROOT_MARGIN as ROOT_MARGIN, REVEAL_THRESHOLD as OBSERVER_THRESHOLD } from '@/composables/revealCycleShared'

type RevealKind = 'header' | 'stagger' | 'experience' | 'record'

interface RevealTarget {
  el: HTMLElement
  kind: RevealKind
  once: boolean
  timer: number
  shown: boolean
}

function setShown(target: RevealTarget, shown: boolean) {
  target.shown = shown
  target.el.classList.toggle('is-armed', !shown)

  if (target.kind === 'record') {
    target.el.classList.toggle('is-shown', shown)
  }

  if (target.kind === 'experience') {
    target.el.classList.toggle('is-traced', shown)
  }
}

function collect(
  selector: string,
  kind: RevealKind,
  targets: RevealTarget[],
  seen: Set<HTMLElement>,
  once = false,
) {
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (seen.has(el) || el.closest('astro-island')) return
    seen.add(el)
    targets.push({ el, kind, once, timer: 0, shown: false })
  })
}

export function initReveals() {
  if (!canObserve()) return

  const targets: RevealTarget[] = []
  const seen = new Set<HTMLElement>()

  // Chapter headers reveal only on the first visit.
  collect('[data-reveal="header"]', 'header', targets, seen, true)
  collect('[data-service]', 'stagger', targets, seen)
  collect('[data-ai-method]', 'stagger', targets, seen)
  collect('[data-ai-integration]', 'stagger', targets, seen)
  collect('[data-stack-group]', 'stagger', targets, seen)
  collect('[data-reveal="experience"]', 'experience', targets, seen)
  collect('[data-education-item]', 'record', targets, seen)
  collect('[data-certification-item]', 'record', targets, seen)
  collect('[data-blog-card]', 'record', targets, seen)
  collect('[data-reveal="hero"]', 'stagger', targets, seen)

  if (!targets.length) return

  const byElement = new Map<Element, RevealTarget>()
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const target = byElement.get(entry.target)
      if (!target) continue

      if (entry.isIntersecting) {
        if (target.timer) {
          window.clearTimeout(target.timer)
          target.timer = 0
        }
        if (!target.shown) setShown(target, true)
        continue
      }

      if (!target.shown || target.timer || target.once) continue

      target.timer = window.setTimeout(() => {
        target.timer = 0
        if (!target.el.isConnected) return

        // Observer state can lag behind scroll, a tab switch or a replaced
        // node. Only arm a target the DOM confirms is fully out of view.
        if (isOnScreen(target.el)) {
          setShown(target, true)
          return
        }

        setShown(target, false)
      }, RESET_DELAY)
    }
  }, { threshold: OBSERVER_THRESHOLD, rootMargin: ROOT_MARGIN })

  for (const target of targets) {
    // The page is already painted. Anything on screen must stay settled;
    // anything below the fold arms silently and enters on scroll.
    setShown(target, isOnScreen(target.el))
    byElement.set(target.el, target)
    observer.observe(target.el)
  }

  window.addEventListener(
    'pagehide',
    () => {
      observer.disconnect()
      for (const target of targets) {
        if (target.timer) window.clearTimeout(target.timer)
        target.timer = 0
      }
    },
    { once: true },
  )
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReveals, { once: true })
  } else {
    initReveals()
  }
}
