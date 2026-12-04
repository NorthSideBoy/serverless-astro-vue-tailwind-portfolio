import { describe, expect, it } from 'vitest'
import { documentsMatch, staleDocumentMessage } from '../src/lib/admin/concurrency'

describe('admin optimistic concurrency', () => {
  it('compares data regardless of Firestore field order', () => {
    expect(documentsMatch({ a: 1, nested: { x: 1, y: 2 } }, { nested: { y: 2, x: 1 }, a: 1 })).toBe(true)
  })

  it('detects changes to nested fields and timestamps', () => {
    expect(documentsMatch({ nested: { x: 1 } }, { nested: { x: 2 } })).toBe(false)
    expect(documentsMatch({ createdAt: { seconds: 1 } }, { createdAt: { seconds: 2 } })).toBe(false)
    expect(staleDocumentMessage).toContain('otra sesión')
  })
})
