import type { AdminCollection, AdminRecord } from '@/lib/admin/validation'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export type CollectionState = {
  status: LoadStatus
  error: string
  loadedAt: number | null
}

export type ToastTone = 'success' | 'error' | 'info'

export type Toast = {
  id: number
  message: string
  tone: ToastTone
}

export const allCollections: AdminCollection[] = [
  'siteSettings',
  'siteSections',
  'stackGroups',
  'technologies',
  'experience',
  'projects',
  'education',
  'certifications',
  'articles',
  'reviews',
  'forms',
]

const READ_STORAGE_KEY = 'sl-admin-read-messages'
const MAX_READ_MESSAGE_IDS = 1000

export function normalizeReadMessageIds(value: readonly unknown[]): string[] {
  const unique = new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0))
  return [...unique].slice(-MAX_READ_MESSAGE_IDS)
}

export function emptyCollections(): Record<AdminCollection, AdminRecord[]> {
  return Object.fromEntries(
    allCollections.map((name) => [name, []]),
  ) as unknown as Record<AdminCollection, AdminRecord[]>
}

export function emptyStates(): Record<AdminCollection, CollectionState> {
  return Object.fromEntries(
    allCollections.map((name) => [name, { status: 'idle', error: '', loadedAt: null }]),
  ) as Record<AdminCollection, CollectionState>
}

export function loadReadMessages(): string[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_STORAGE_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? normalizeReadMessageIds(parsed) : []
  } catch {
    return []
  }
}

export function saveReadMessages(value: readonly string[]): string[] {
  const normalized = normalizeReadMessageIds(value)
  try {
    localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // Read state is a convenience; storage can be unavailable.
  }
  return normalized
}
