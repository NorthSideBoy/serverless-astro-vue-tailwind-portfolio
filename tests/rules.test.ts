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
    expect(rules).toContain('data.id == entryId')
  })

  it('requires a 1-5 rating on visitor writes and re-moderates admin rating edits', () => {
    expect(rules).toContain("'rating'")
    expect(rules).toContain('data.rating is int')
    expect(rules).toContain('data.rating >= 1')
    expect(rules).toContain('data.rating <= 5')
    expect(rules).toContain("['rating', 'quote', 'experienceIds', 'projectIds', 'author']")
    expect(rules).toContain("['approved', 'order', 'rating', 'quote', 'experienceIds', 'projectIds', 'author', 'updatedAt', 'schemaVersion']")
  })

  it('keeps the owner list query filtered by authorUid', () => {
    const reviewMatch = rules.slice(rules.indexOf('match /reviews/'), rules.indexOf('match /adminAudit/'))
    expect(reviewMatch).toContain('allow get, list: if isAdmin()')
    expect(reviewMatch).toContain('resource.data.authorUid == request.auth.uid')
    expect(reviewMatch).toContain('hasPrivateDeleteAudit(reviewId, \'reviews\')')
  })

  it('requires an atomic private-record deletion audit written by the signed-in admin', () => {
    expect(rules).toContain('function hasPrivateDeleteAudit(recordId, collectionName)')
    expect(rules).toContain('existsAfter(/databases/$(database)/documents/adminAudit/$(recordId))')
    expect(rules).toContain('data.actorUid == request.auth.uid')
    expect(rules).toContain('data.recordId == recordId')
    expect(rules).toContain('data.recordId == entryId')
    expect(rules).toContain("hasPrivateDeleteAudit(messageId, 'forms')")
    expect(rules).toContain("request.resource.data.collection == 'forms'")
    expect(rules).toContain("request.resource.data.collection == 'reviews'")
  })
})
