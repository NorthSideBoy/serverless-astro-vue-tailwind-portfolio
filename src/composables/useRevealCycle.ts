import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { useSurfaceContext } from './useSurfaceContext'
import {
  canObserve,
  isInView,
  isOnScreen,
  REVEAL_RESET_DELAY,
  REVEAL_ROOT_MARGIN,
  REVEAL_THRESHOLD,
  type RevealOptions,
} from './revealCycleShared'

/**
 * Repeatable entrance state for a single element.
 *
 * `armed` means "hidden and ready to play". A target that is below the fold
 * mounts armed; if it is already in view it mounts settled, so content never
 * flashes in after paint. Once it has been fully out of view for `resetDelay`
 * it arms again, and the next entry releases it exactly once. The observer
 * stays mounted for the lifetime of the component. Pass `once` for chapter
 * headers and similar markers that should register the first time and then
 * stay settled.
 */
export function useRevealCycle(target: Ref<HTMLElement | null>, options: RevealOptions = {}) {
  const {
    resetDelay = REVEAL_RESET_DELAY,
    // Any visible part means "already on screen" for a hydrated island: the
    // element may have been server-rendered and visible before hydration, so
    // hiding it to replay an entrance would flash. Below-fold targets still
    // arm normally.
    mountThreshold = 1,
    rootMargin = REVEAL_ROOT_MARGIN,
    threshold = REVEAL_THRESHOLD,
    once = false,
    enabled = true,
  } = options
  const surface = useSurfaceContext()

  const armed = ref(false)
  let observer: IntersectionObserver | null = null
  let resetTimer = 0
  let visible = false

  function clearReset() {
    if (!resetTimer) return
    window.clearTimeout(resetTimer)
    resetTimer = 0
  }

  function onIntersect(entries: IntersectionObserverEntry[]) {
    const entry = entries[0]
    if (!entry) return

    if (entry.isIntersecting) {
      visible = true
      clearReset()
      armed.value = false
      return
    }

    visible = false
    if (armed.value || once) return

    clearReset()
    resetTimer = window.setTimeout(() => {
      resetTimer = 0
      const element = target.value
      if (!element) return

      // The last observer entry may be stale by the time the delay expires.
      // Check the live rectangle so a target that came back on screen (or was
      // replaced) is never hidden without a notification to release it.
      if (isOnScreen(element)) {
        visible = true
        armed.value = false
        return
      }

      if (!visible) armed.value = true
    }, resetDelay)
  }

  onMounted(() => {
    const element = target.value
    if (!surface.capabilities.reveal || !enabled || !element || !canObserve()) return

    visible = isInView(element, mountThreshold)
    armed.value = !visible

    observer = new IntersectionObserver(onIntersect, { threshold, rootMargin })
    observer.observe(element)
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
    clearReset()
  })

  return { armed }
}
