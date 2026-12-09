/** Move focus to the first invalid control after a failed save. */
export function focusFirstInvalid(): void {
  const field = document.querySelector<HTMLElement>('[data-invalid="true"]')
  const candidates = field?.querySelectorAll<HTMLElement>(
    'input:not([type="file"]), select, textarea, [contenteditable="true"]',
  )
  const control = candidates
    ? [...candidates].find((element) => element.offsetParent !== null)
    : null
  if (control) {
    control.focus({ preventScroll: true })
    control.scrollIntoView({ block: 'center', behavior: 'auto' })
    return
  }
  const summary = document.querySelector<HTMLElement>('[data-validation-summary]')
  if (summary) {
    summary.focus({ preventScroll: true })
    summary.scrollIntoView({ block: 'center', behavior: 'auto' })
  }
}
