/**
 * Each flat skeleton sketch plays its entrance once when it enters the
 * viewport, then runs a slow ambient loop only while it stays visible and the
 * tab is active. The complete final frame is already rendered, so no-script and
 * reduced-motion visitors see a still illustration.
 */
const INTRO_FALLBACK_MS = 1900

type SketchState = {
  introStarted: boolean
  introDone: boolean
  visible: boolean
}

function initAiSketches() {
  const sketches = [...document.querySelectorAll<HTMLElement>('[data-ai-sketch]')]
  if (!sketches.length) return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  if (typeof IntersectionObserver === 'undefined') return

  const states = new Map<HTMLElement, SketchState>()
  const pageVisible = () => document.visibilityState !== 'hidden'

  const setLive = (sketch: HTMLElement, allow: boolean) => {
    const state = states.get(sketch)
    if (!state) return
    const live = allow && state.introDone && state.visible && pageVisible()
    sketch.classList.toggle('is-live', live)
  }

  const completeIntro = (sketch: HTMLElement) => {
    const state = states.get(sketch)
    if (!state || state.introDone) return
    state.introDone = true
    setLive(sketch, true)
  }

  const startIntro = (sketch: HTMLElement) => {
    const state = states.get(sketch)
    if (!state || state.introStarted) return
    state.introStarted = true
    sketch.classList.add('is-playing')
    const clock = sketch.querySelector<HTMLElement>('.ai-sketch__clock')
    if (!clock) {
      window.setTimeout(() => completeIntro(sketch), INTRO_FALLBACK_MS)
      return
    }
    clock.addEventListener('animationend', () => completeIntro(sketch), { once: true })
  }

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const sketch = entry.target as HTMLElement
      const state = states.get(sketch)
      if (!state) continue
      state.visible = entry.isIntersecting
      if (!entry.isIntersecting) {
        setLive(sketch, false)
        continue
      }
      if (!state.introStarted) startIntro(sketch)
      else setLive(sketch, true)
    }
  }, { threshold: 0.3 })

  const onVisibilityChange = () => {
    const visible = pageVisible()
    for (const sketch of sketches) setLive(sketch, visible)
  }

  sketches.forEach(sketch => {
    states.set(sketch, { introStarted: false, introDone: false, visible: false })
    observer.observe(sketch)
  })
  document.addEventListener('visibilitychange', onVisibilityChange)
  window.addEventListener('pagehide', () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', onVisibilityChange)
  }, { once: true })
}

if (typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAiSketches, { once: true })
  } else {
    initAiSketches()
  }
}
