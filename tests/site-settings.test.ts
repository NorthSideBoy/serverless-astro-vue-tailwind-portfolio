import { describe, expect, it } from 'vitest'
import { siteSettingsSchema } from '../src/data/schemas/siteSettings'
import { sectionIds, siteSectionSchema } from '../src/data/schemas/siteSection'
import { sectionDefinitions, orderedSectionIds } from '../src/data/sections/definitions'
import { sectionSeeds, settingsSeed } from '../src/data/sectionSeeds'
import { fixtureDocuments } from '../src/lib/server/fixtures'

describe('site settings contract', () => {
  it('accepts the bootstrap settings and rejects private or malformed values', () => {
    expect(siteSettingsSchema.safeParse(settingsSeed).success).toBe(true)
    expect(siteSettingsSchema.safeParse(fixtureDocuments.siteSettings[0]).success).toBe(true)

    const invalidEmail = structuredClone(settingsSeed) as Record<string, any>
    invalidEmail.contact.email = 'not-an-email'
    expect(siteSettingsSchema.safeParse(invalidEmail).success).toBe(false)

    const insecureSocial = structuredClone(settingsSeed) as Record<string, any>
    insecureSocial.contact.socials[0].href = 'http://example.com'
    expect(siteSettingsSchema.safeParse(insecureSocial).success).toBe(false)
  })

  it('keeps one ordered definition and one valid document per section', () => {
    expect(orderedSectionIds).toEqual([...sectionIds])
    for (const id of sectionIds) {
      const definition = sectionDefinitions[id]
      expect(definition.id).toBe(id)
      expect(definition.groups.length).toBeGreaterThan(0)
      expect(siteSectionSchema.safeParse({ id, copy: sectionSeeds[id] }).success).toBe(true)

      for (const group of definition.groups) {
        const groupPath = 'path' in group ? group.path : undefined
        for (const field of group.fields) {
          const path = groupPath ? `${groupPath}.${field.key}` : field.key
          const value = path.split('.').reduce<unknown>((current, key) => {
            if (!current || typeof current !== 'object') return undefined
            return (current as Record<string, unknown>)[key]
          }, sectionSeeds[id].es)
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
