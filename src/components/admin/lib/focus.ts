import { nextTick } from 'vue'

/** Move focus to the first invalid control after a failed save. */
export async function focusFirstInvalid(): Promise<void> {
  const field = document.querySelector<HTMLElement>('[data-invalid="true"], [aria-invalid="true"]')
  const expand = field?.closest('[data-block-type]')?.querySelector<HTMLButtonElement>('[data-block-toggle][aria-expanded="false"]')
  if (expand) {
    expand.click()
    await nextTick()
  }
  const selector = 'input:not([type="file"]), select, textarea, [contenteditable="true"]'
  const candidates = field?.matches(selector) ? [field] : field?.querySelectorAll<HTMLElement>(selector)
  const control = [...(candidates ?? [])].find((element) => !element.matches(':disabled') && element.getClientRects().length)
    ?? field?.querySelector<HTMLElement>('button:not(:disabled)')
  if (control) {
    control.focus({ preventScroll: true })
    control.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    return
  }
  const summary = document.querySelector<HTMLElement>('[data-validation-summary]')
  if (summary) {
    summary.focus({ preventScroll: true })
    summary.scrollIntoView({ block: 'center', behavior: 'auto' })
  }
}
