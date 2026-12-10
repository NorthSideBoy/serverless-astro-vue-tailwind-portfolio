import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = resolve(fileURLToPath(import.meta.url), '..')
const rules = readFileSync(resolve(here, '../firestore.rules'), 'utf8')

describe('Firestore schema v2 rules', () => {
  it('requires UUID document IDs and schema version 2', () => {
    expect(rules).toContain('function isUuid(value)')
    expect(rules).toContain('request.resource.data.schemaVersion == 2')
    expect(rules).toContain('isUuid(documentId)')
  })

  it('separates the review document ID from the Firebase UID', () => {
    expect(rules).not.toContain('reviewId == request.auth.uid')
    expect(rules).toContain('data.authorUid == request.auth.uid')
    expect(rules).toContain('resource.data.authorUid == request.auth.uid')
  })

  it('uses UUID IDs for reviews, forms and audit entries', () => {
    expect(rules).toContain('isValidReviewData(request.resource.data, reviewId)')
    expect(rules).toContain('isValidContactMessage(request.resource.data, messageId)')
    expect(rules).toContain('request.resource.data.id == entryId')
  })

  it('keeps the owner list query filtered by authorUid', () => {
    const reviewMatch = rules.slice(rules.indexOf('match /reviews/'), rules.indexOf('match /adminAudit/'))
    expect(reviewMatch).toContain('allow get, list: if isAdmin()')
    expect(reviewMatch).toContain('resource.data.authorUid == request.auth.uid')
    expect(reviewMatch).toContain("allow delete: if isAdmin()")
  })
})
