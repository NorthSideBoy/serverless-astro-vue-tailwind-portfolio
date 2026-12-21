import { copyText } from './format'
import type { ToastTone } from './storeState'

type Notify = (message: string, tone?: ToastTone) => void

export async function copyWithNotice(
  value: string,
  notify: Notify,
  messages: { success: string; error: string },
): Promise<boolean> {
  try {
    await copyText(value)
    notify(messages.success, 'info')
    return true
  } catch {
    notify(messages.error, 'error')
    return false
  }
}
