import { describe, expect, it } from 'vitest'
import { FIXTURE_IDS, fixtureDocuments, loadFixtureContent } from '../src/lib/server/fixtures'
import { parseCollection } from '../src/data/schemas/registry'
import { siteSectionPayloadSchema, type SiteSections } from '../src/data/schemas/siteSection'
import { resolveTechnologyIcon } from '../src/lib/server/techIcons'

const aiSection = fixtureDocuments.siteSections.find(row => row.sectionId === 'ai')!

describe('AI chapter fixture', () => {
  it('stores method links as technology and concept references', () => {
    expect(siteSectionPayloadSchema.safeParse({ sectionId: 'ai', copy: aiSection.copy }).success).toBe(true)
    const copy = aiSection.copy as SiteSections['ai']
    expect(copy.es.method).toHaveLength(6)
    expect(copy.es.integrations).toHaveLength(6)

    const technologies = parseCollection('technologies', fixtureDocuments.technologies)
    const byId = new Map(technologies.map(technology => [technology.id, technology]))
    for (const locale of ['es', 'en'] as const) {
      const links = copy[locale].method.flatMap(item => item.tech ?? [])
      expect(links).toHaveLength(19)
      expect(new Set(links.map(reference => reference.id)).size).toBe(links.length)
      for (const reference of links) {
        expect(byId.get(reference.id), reference.id).toBeDefined()
        expect(reference.label).toBeUndefined()
      }
    }

    const concepts = technologies.filter(technology => technology.type === 'concept')
    expect(concepts).toHaveLength(FIXTURE_IDS.aiConcepts.length)
    expect(concepts.map(concept => concept.id).sort()).toEqual([...FIXTURE_IDS.aiConcepts].sort())
    expect(concepts.every(concept => !concept.stackGroupId && concept.href && concept.icon)).toBe(true)
    expect(concepts.every(concept => concept.hoverColor?.dark && concept.hoverColor.light)).toBe(true)
  })

  it('rejects duplicate references inside a method block', () => {
    const copy = structuredClone(aiSection.copy) as SiteSections['ai']
    const first = copy.es.method[0]!.tech![0]!
    copy.es.method[0]!.tech!.push({ ...first })
    expect(siteSectionPayloadSchema.safeParse({ sectionId: 'ai', copy }).success).toBe(false)
  })

  it('keeps the AI stack tools metadata', () => {
    const technologies = parseCollection('technologies', fixtureDocuments.technologies)
    const aiTools = technologies.filter(item => item.stackGroupId === FIXTURE_IDS.groupAi)
    expect(aiTools).toHaveLength(FIXTURE_IDS.aiTools.length)
    expect(new Set(technologies.map(row => row.order)).size).toBe(technologies.length)
    for (const tool of aiTools) {
      expect(tool.type).toBe('technology')
      expect(tool.href).toMatch(/^https:\/\/example\.com\/fixture-tool-/)
      expect(tool.hoverColor).toEqual({ dark: '#112233', light: '#445566' })
      if (tool.icon && !tool.icon.startsWith('lucide:')) {
        expect(resolveTechnologyIcon(tool.icon)?.slug).toBe(tool.icon)
      }
    }
  })

  it('builds the public graph with all AI links resolved', () => {
    const content = loadFixtureContent()
    expect(content.sections.ai.es.method[0]?.tech).toEqual((aiSection.copy as SiteSections['ai']).es.method[0]?.tech)
    expect(content.technologies.filter(technology => technology.type === 'concept').map(technology => technology.name))
      .toEqual(FIXTURE_IDS.aiConcepts.map((_, index) => `Fixture Concept ${index + 1}`))
  })
})
