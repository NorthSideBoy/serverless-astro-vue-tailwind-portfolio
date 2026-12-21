import { contactSubmitErrorKey, type ContactSubmitErrorKey } from '@/lib/forms/errors'
import { useAsyncSubmission } from './useAsyncSubmission'

export type ContactSubmissionState = 'idle' | 'sending' | 'success' | 'error'

export function useContactSubmission() {
  return useAsyncSubmission<ContactSubmissionState, ContactSubmitErrorKey>({
    idle: 'idle',
    pending: 'sending',
    success: 'success',
    error: 'error',
    mapError: contactSubmitErrorKey,
  })
}
