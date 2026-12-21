import { errorCode } from '@/lib/errorCode'

export type ContactSubmitErrorKey =
  | 'permission-denied'
  | 'network'
  | 'quota'
  | 'unknown'

export function contactSubmitErrorKey(error: unknown): ContactSubmitErrorKey {
  switch (errorCode(error)) {
    case 'permission-denied':
      return 'permission-denied'
    case 'unavailable':
    case 'network-request-failed':
      return 'network'
    case 'resource-exhausted':
      return 'quota'
    default:
      return 'unknown'
  }
}
