import { onBeforeUnmount, ref, type Ref } from 'vue'

type PointerReorderOptions = {
  container: Ref<HTMLElement | null>
  /** Clamp a raw drop target before it is highlighted or applied. */
  resolveTarget?: (from: number, to: number) => number
  /** Return the index where the item actually landed, if it was clamped. */
  onMove: (from: number, to: number) => number | void
}

/**
 * Pointer-driven list reordering with a short movement threshold, so a click
 * on the handle never reorders by accident. Keyboard controls stay in the
 * consumer; the handle is a regular button with arrow-key handlers.
 */
export function usePointerReorder(options: PointerReorderOptions) {
  const draggingIndex = ref<number | null>(null)
  const overIndex = ref<number | null>(null)

  let pendingIndex: number | null = null
  let startX = 0
  let startY = 0
  let active = false
  let scrollElement: HTMLElement | null = null

  function indexFromPoint(x: number, y: number): number | null {
    const element = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-reorder-index]')
    if (!element) return null
    if (options.container.value && !options.container.value.contains(element)) return null
    const value = Number(element.dataset.reorderIndex)
    return Number.isInteger(value) ? value : null
  }

  function autoScroll(clientY: number) {
    if (!scrollElement) return
    const rect = scrollElement.getBoundingClientRect()
    if (clientY < rect.top + 56) scrollElement.scrollTop -= 12
    else if (clientY > rect.bottom - 56) scrollElement.scrollTop += 12
  }

  function onPointerMove(event: PointerEvent) {
    if (pendingIndex === null) return
    if (!active) {
      const distance = Math.hypot(event.clientX - startX, event.clientY - startY)
      if (distance < 5) return
      active = true
      draggingIndex.value = pendingIndex
      document.body.style.userSelect = 'none'
      document.body.style.cursor = 'grabbing'
    }

    event.preventDefault()
    autoScroll(event.clientY)
    const rawTarget = indexFromPoint(event.clientX, event.clientY)
    const from = draggingIndex.value
    if (rawTarget === null || from === null) return
    const target = options.resolveTarget ? options.resolveTarget(from, rawTarget) : rawTarget
    overIndex.value = target
    if (from === target) return
    const landed = options.onMove(from, target)
    draggingIndex.value = typeof landed === 'number' ? landed : target
  }

  function removeListeners() {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }

  function finish() {
    removeListeners()
    if (active) {
      document.body.style.userSelect = ''
      document.body.style.cursor = ''
    }
    pendingIndex = null
    active = false
    draggingIndex.value = null
    overIndex.value = null
    scrollElement = null
  }

  function onPointerUp() {
    finish()
  }

  function start(index: number, event: PointerEvent) {
    if (pendingIndex !== null) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pendingIndex = index
    startX = event.clientX
    startY = event.clientY
    active = false
    const target = event.target instanceof Element ? event.target : null
    scrollElement = target?.closest<HTMLElement>('.admin-scroll')
      ?? (event.currentTarget as HTMLElement | null)?.closest<HTMLElement>('.admin-scroll')
      ?? null
    window.addEventListener('pointermove', onPointerMove, { passive: false })
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  onBeforeUnmount(finish)

  return { draggingIndex, overIndex, start }
}
