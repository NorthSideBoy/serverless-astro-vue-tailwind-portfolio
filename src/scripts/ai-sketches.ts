/**
 * Mount the CSS timelines once. Visibility only controls play state so a
 * scroll or tab switch preserves both the entrance and the ambient cycle.
 */
function initAiSketches() {
  if (typeof window.matchMedia !== 'function' || typeof IntersectionObserver === 'undefined') return
  const sketches = [...document.querySelectorAll<HTMLElement>('[data-ai-sketch]')]
    .filter(sketch => !sketch.closest('astro-island'))
  if (!sketches.length) return

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const visible = new Set<HTMLElement>()

  function sync(sketch: HTMLElement) {
    const active = visible.has(sketch) && !document.hidden && !reduced.matches
    if (active) sketch.classList.add('is-playing')
    sketch.classList.toggle('is-live', active)
    // Don't replay an entrance over a still frame when motion is re-enabled.
    if (reduced.matches && (visible.has(sketch) || sketch.classList.contains('is-playing'))) {
      sketch.classList.add('is-settled')
    }
  }

  const syncAll = () => sketches.forEach(sync)
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const sketch = entry.target as HTMLElement
      if (entry.isIntersecting) visible.add(sketch)
      else visible.delete(sketch)
      sync(sketch)
    }
  })

  function observe() {
    sketches.forEach(sketch => observer.observe(sketch))
    document.addEventListener('visibilitychange', syncAll)
    reduced.addEventListener?.('change', syncAll)
  }

  observe()
  window.addEventListener('pagehide', () => {
    observer.disconnect()
    visible.clear()
    syncAll()
    document.removeEventListener('visibilitychange', syncAll)
    reduced.removeEventListener?.('change', syncAll)
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) observe()
  })
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initAiSketches, { once: true })
} else {
  initAiSketches()
}
