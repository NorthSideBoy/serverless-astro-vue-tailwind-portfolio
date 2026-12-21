import { publishErrorKey, type PublishErrorKey } from '@/lib/reviews/errors'
import { useAsyncSubmission } from './useAsyncSubmission'

export type ReviewSubmissionState = 'idle' | 'publishing' | 'success' | 'error'

export function useReviewSubmission() {
  return useAsyncSubmission<ReviewSubmissionState, PublishErrorKey>({
    idle: 'idle',
    pending: 'publishing',
    success: 'success',
    error: 'error',
    mapError: publishErrorKey,
  })
}
