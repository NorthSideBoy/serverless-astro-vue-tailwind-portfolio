import { nextTick, onBeforeUnmount, ref, watch } from 'vue'

/**
 * Snapshot undo/redo for the admin editor draft. Keeps the last 60 snapshots
 * and debounces rapid edits so each meaningful change is one history step.
 */
export function useAdminDraftHistory(options: {
  source: object
  snapshot: () => string
  restore: (snapshot: string) => void
}) {
  const history = ref<string[]>([])
  const historyIndex = ref(-1)
  const applyingHistory = ref(false)
  let historyTimer: number | undefined

  function reset() {
    window.clearTimeout(historyTimer)
    historyTimer = undefined
    history.value = [options.snapshot()]
    historyIndex.value = 0
  }

  function push() {
    const snapshot = options.snapshot()
    if (snapshot === history.value[historyIndex.value]) return
    const next = history.value.slice(0, historyIndex.value + 1)
    next.push(snapshot)
    if (next.length > 60) next.shift()
    history.value = next
    historyIndex.value = next.length - 1
  }

  function flush() {
    if (historyTimer === undefined) return
    window.clearTimeout(historyTimer)
    historyTimer = undefined
    push()
  }

  function apply(index: number) {
    const snapshot = history.value[index]
    if (!snapshot) return
    applyingHistory.value = true
    options.restore(snapshot)
    historyIndex.value = index
    window.clearTimeout(historyTimer)
    historyTimer = undefined
    void nextTick(() => { applyingHistory.value = false })
  }

  function undo() {
    flush()
    if (historyIndex.value > 0) apply(historyIndex.value - 1)
  }

  function redo() {
    flush()
    if (historyIndex.value < history.value.length - 1) apply(historyIndex.value + 1)
  }

  watch(options.source, () => {
    if (applyingHistory.value) return
    window.clearTimeout(historyTimer)
    historyTimer = window.setTimeout(() => {
      historyTimer = undefined
      push()
    }, 350)
  }, { deep: true })

  onBeforeUnmount(() => {
    window.clearTimeout(historyTimer)
  })

  return { history, historyIndex, reset, undo, redo }
}
