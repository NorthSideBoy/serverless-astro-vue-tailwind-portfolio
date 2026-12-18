import type { Directive } from 'vue'

const MARGIN = 12
const cleanups = new WeakMap<HTMLElement, () => void>()

function menuOf(details: HTMLElement): HTMLElement | null {
  return details.querySelector<HTMLElement>(':scope > .admin-document-menu')
}

function reset(menu: HTMLElement) {
  menu.style.position = ''
  menu.style.left = ''
  menu.style.right = ''
  menu.style.top = ''
  menu.style.width = ''
  menu.style.maxHeight = ''
}

function place(details: HTMLElement) {
  const menu = menuOf(details)
  const trigger = details.querySelector<HTMLElement>(':scope > summary')
  if (!menu || !trigger) return

  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const width = Math.min(240, Math.max(160, viewportWidth - MARGIN * 2))
  const triggerRect = trigger.getBoundingClientRect()

  menu.style.position = 'fixed'
  menu.style.right = 'auto'
  menu.style.width = `${width}px`
  menu.style.maxHeight = 'none'
  menu.style.left = '0px'
  menu.style.top = '0px'

  const naturalHeight = menu.scrollHeight
  const belowTop = triggerRect.bottom + 4
  const aboveBottom = triggerRect.top - 4
  const belowSpace = Math.max(0, viewportHeight - MARGIN - belowTop)
  const aboveSpace = Math.max(0, aboveBottom - MARGIN)
  const preferAbove = naturalHeight > belowSpace && aboveSpace > belowSpace
  const available = Math.max(120, preferAbove ? aboveSpace : belowSpace)
  const height = Math.min(naturalHeight, available)
  const top = preferAbove
    ? Math.max(MARGIN, aboveBottom - height)
    : Math.min(belowTop, Math.max(MARGIN, viewportHeight - MARGIN - height))

  let left = triggerRect.right - width
  left = Math.max(MARGIN, Math.min(left, viewportWidth - MARGIN - width))

  menu.style.left = `${Math.round(left)}px`
  menu.style.top = `${Math.round(top)}px`
  menu.style.maxHeight = `${Math.round(available)}px`
}

export const vAdminMenu: Directive<HTMLDetailsElement> = {
  mounted(details) {
    const update = () => {
      if (details.open) place(details)
      else {
        const menu = menuOf(details)
        if (menu) reset(menu)
      }
    }
    const onScroll = (event: Event) => {
      if (!details.open) return
      const menu = menuOf(details)
      if (menu && event.target instanceof Node && menu.contains(event.target)) return
      update()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!details.open) return
      if (event.target instanceof Node && details.contains(event.target)) return
      details.open = false
    }
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !details.open) return
      details.open = false
      details.querySelector<HTMLElement>(':scope > summary')?.focus()
    }

    details.addEventListener('toggle', update)
    window.addEventListener('resize', update)
    window.addEventListener('scroll', onScroll, true)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeydown)
    cleanups.set(details, () => {
      details.removeEventListener('toggle', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', onScroll, true)
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeydown)
    })
  },
  beforeUnmount(details) {
    cleanups.get(details)?.()
    cleanups.delete(details)
  },
}
