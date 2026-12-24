import { describe, expect, it } from 'vitest'
import { siteSettingsPayloadSchema } from '../src/data/schemas/siteSettings'
import { sectionIds, siteSectionPayloadSchema } from '../src/data/schemas/siteSection'
import { sectionDefinitions, orderedSectionIds } from '../src/data/sections/definitions'
import { sectionSeeds, settingsSeed } from '../src/data/sectionSeeds'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { normalizeLegacyEditorialDocument } from '../src/data/schemas/legacy'

describe('site settings contract', () => {
  it('accepts the bootstrap settings and rejects private or malformed values', () => {
    expect(siteSettingsPayloadSchema.safeParse(settingsSeed).success).toBe(true)
    const { id: _id, schemaVersion: _version, createdAt: _createdAt, updatedAt: _updatedAt, ...fixturePayload } = fixtureDocuments.siteSettings[0]!
    expect(siteSettingsPayloadSchema.safeParse(fixturePayload).success).toBe(true)

    const invalidEmail = structuredClone(settingsSeed) as Record<string, any>
    invalidEmail.contact.email = 'not-an-email'
    expect(siteSettingsPayloadSchema.safeParse(invalidEmail).success).toBe(false)

    const insecureSocial = structuredClone(settingsSeed) as Record<string, any>
    insecureSocial.contact.socials[0].href = 'http://example.com'
    expect(siteSettingsPayloadSchema.safeParse(insecureSocial).success).toBe(false)
  })

  it('drops retired identity plate fields on read without mutating the source', () => {
    const { id: _id, schemaVersion: _version, createdAt: _createdAt, updatedAt: _updatedAt, ...fixturePayload } = fixtureDocuments.siteSettings[0]!
    const source = structuredClone(fixturePayload) as Record<string, any>
    source.identity.since = '2021'
    source.identity.languages = { es: 'Español / Inglés', en: 'Spanish / English' }
    expect(siteSettingsPayloadSchema.safeParse(source).success).toBe(false)

    const normalized = normalizeLegacyEditorialDocument('siteSettings', source)
    expect(normalized.identity).not.toHaveProperty('since')
    expect(normalized.identity).not.toHaveProperty('languages')
    expect(siteSettingsPayloadSchema.safeParse(normalized).success).toBe(true)
    expect(source.identity.since).toBe('2021')
  })

  it('upgrades the legacy role string to the bilingual AI-powered role', () => {
    const { id: _id, schemaVersion: _version, createdAt: _createdAt, updatedAt: _updatedAt, ...fixturePayload } = fixtureDocuments.siteSettings[0]!
    const source = structuredClone(fixturePayload) as Record<string, any>
    source.identity.role = 'BACKEND-LEANING FULL STACK DEVELOPER'
    const normalized = normalizeLegacyEditorialDocument('siteSettings', source)
    expect((normalized.identity as Record<string, any>).role).toEqual({
      es: 'BACKEND-LEANING FULL STACK DEVELOPER · Impulsado por IA',
      en: 'BACKEND-LEANING FULL STACK DEVELOPER · AI-Powered',
    })
    expect(siteSettingsPayloadSchema.safeParse(normalized).success).toBe(true)

    source.identity.role = 'Custom role'
    expect((normalizeLegacyEditorialDocument('siteSettings', source).identity as Record<string, any>).role)
      .toEqual({ es: 'Custom role', en: 'Custom role' })
  })

  it('keeps one ordered definition and one valid document per section', () => {
    expect(orderedSectionIds).toEqual([...sectionIds])
    for (const id of sectionIds) {
      const definition = sectionDefinitions[id]
      expect(definition.id).toBe(id)
      expect(definition.groups.length).toBeGreaterThan(0)
      expect(siteSectionPayloadSchema.safeParse({ sectionId: id, copy: sectionSeeds[id] }).success).toBe(true)

      for (const group of definition.groups) {
        const groupPath = 'path' in group ? group.path : undefined
        for (const field of group.fields) {
          const path = groupPath ? `${groupPath}.${field.key}` : field.key
          const value = path.split('.').reduce<unknown>((current, key) => {
            if (!current || typeof current !== 'object') return undefined
            return (current as Record<string, unknown>)[key]
          }, sectionSeeds[id].es)
          if (field.optional && value === undefined) continue
          expect(value, `${id}.${path} must exist in the seed`).toBeDefined()

          if (field.type === 'localized-object-list' && field.itemFields) {
            const items = Array.isArray(value) ? value as Record<string, unknown>[] : []
            expect(items.length, `${id}.${path} must contain items`).toBeGreaterThan(0)
            for (const itemField of field.itemFields) {
              expect(items[0]![itemField.key], `${id}.${path}[0].${itemField.key} must exist`).toBeDefined()
            }
          }
        }
      }
    }
  })
})
