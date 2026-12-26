import { prefersReducedMotion } from './prefersReducedMotion'

/** Shared by the static experience section and the hydrated Vue cards. */
export function toggleTechReferences(event: Event) {
  const button = event.currentTarget as HTMLButtonElement
  const list = button.closest<HTMLElement>('[data-tech-list]')
  if (!list) return

  const more = list.querySelector<HTMLButtonElement>('[data-tech-toggle]')
  if (!more) return
  const expand = button === more
  const animate = !prefersReducedMotion() && typeof list.animate === 'function'
  const before = animate ? list.getBoundingClientRect().height : 0
  more.setAttribute('aria-expanded', String(expand))

  if (animate) {
    list.getAnimations().find(animation => animation.id === 'tech-disclosure')?.cancel()
    const after = list.getBoundingClientRect().height
    list.animate(
      [{ height: `${before}px`, overflow: 'clip' }, { height: `${after}px`, overflow: 'clip' }],
      { id: 'tech-disclosure', duration: expand ? 220 : 160, easing: 'ease-out' },
    )
  }
  const target = expand ? list.querySelector<HTMLElement>('[data-tech-extra] a, [data-tech-collapse]') ?? more : more
  target.focus({ preventScroll: true })
  if (!expand || (event instanceof MouseEvent && event.detail === 0)) {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}
