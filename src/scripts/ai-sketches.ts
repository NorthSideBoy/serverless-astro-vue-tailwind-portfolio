/**
 * Play each flat skeleton sketch once when it enters the viewport.
 * Its final composition is already rendered, so no-script and reduced-motion
 * visitors see a complete illustration.
 */
function initAiSketches() {
  const sketches = [...document.querySelectorAll<HTMLElement>('[data-ai-sketch]')]
  if (!sketches.length) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (typeof IntersectionObserver === 'undefined') return

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('is-playing')
      observer.unobserve(entry.target)
    }
  }, { threshold: 0.3 })

  sketches.forEach(sketch => observer.observe(sketch))
  window.addEventListener('pagehide', () => observer.disconnect(), { once: true })
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAiSketches, { once: true })
  } else {
    initAiSketches()
  }
}
