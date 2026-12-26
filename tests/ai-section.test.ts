import { describe, expect, it } from 'vitest'
import { aiCopy } from '../src/data/aiContent'
import { aiConceptList } from '../src/data/aiConcepts'
import { aiStackGroupId, aiStackTools } from '../src/data/aiStack'
import { parseCollection } from '../src/data/schemas/registry'
import { siteSectionPayloadSchema, type SiteSections } from '../src/data/schemas/siteSection'
import { fixtureDocuments, loadFixtureContent } from '../src/lib/server/fixtures'
import { resolveTechnologyIcon } from '../src/lib/server/techIcons'

describe('AI chapter', () => {
  it('stores method links as technology and concept references', () => {
    const section = fixtureDocuments.siteSections.find(row => row.sectionId === 'ai')!
    expect(section.copy).toEqual(aiCopy)
    expect(siteSectionPayloadSchema.safeParse({ sectionId: 'ai', copy: section.copy }).success).toBe(true)
    const copy = section.copy as SiteSections['ai']
    expect(copy.es.method).toHaveLength(6)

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
    expect(concepts.map(concept => concept.name)).toEqual(aiConceptList.map(concept => concept.name))
    expect(concepts.map(concept => concept.name)).toEqual([
      'SDD', 'Acceptance criteria', 'Context engineering', 'LLM wiki',
      'Agent skills', 'Agent evaluation', 'Human-in-the-loop',
    ])
    expect(concepts.every(concept => !concept.stackGroupId && concept.href && concept.icon)).toBe(true)
    expect(concepts.every(concept => concept.hoverColor?.dark && concept.hoverColor.light)).toBe(true)
  })

  it('rejects duplicate references inside a method block', () => {
    const copy = structuredClone(aiCopy)
    const first = copy.es.method[0]!.tech![0]!
    copy.es.method[0]!.tech!.push({ ...first })
    expect(siteSectionPayloadSchema.safeParse({ sectionId: 'ai', copy }).success).toBe(false)
  })

  it('keeps the AI stack tools metadata', () => {
    const technologies = parseCollection('technologies', fixtureDocuments.technologies)
    const aiTools = technologies.filter(item => item.stackGroupId === aiStackGroupId)
    expect(aiTools).toHaveLength(aiStackTools.length)
    expect(new Set(technologies.map(row => row.order)).size).toBe(technologies.length)
    for (const [name, icon, dark, light] of [
      ['OpenCode', 'opencode', '#e6eef2', '#111820'],
      ['Claude Code', 'claudecode', '#d97757', '#b24d2a'],
      ['Codex', 'lucide:terminal', '#e6eef2', '#111820'],
      ['DeepSeek Harness', 'deepseek', '#5786fe', '#2857c7'],
      ['OpenAI', 'lucide:layers', '#e6eef2', '#111820'],
      ['Anthropic', 'anthropic', '#e6ded3', '#191919'],
      ['Google Gemini', 'googlegemini', '#8e75b2', '#65498f'],
      ['DeepSeek', 'deepseek', '#5786fe', '#2857c7'],
      ['OpenRouter', 'openrouter', '#94a3b8', '#475569'],
      ['Ollama', 'ollama', '#e6eef2', '#111820'],
      ['LM Studio', 'lmstudio', '#e6eef2', '#111820'],
      ['MCP', 'modelcontextprotocol', '#e6eef2', '#111820'],
    ] as const) {
      const tool = aiTools.find(item => item.name === name)!
      expect(tool.icon).toBe(icon)
      if (!icon.startsWith('lucide:')) expect(resolveTechnologyIcon(tool.icon)?.slug).toBe(icon)
      expect(tool.hoverColor).toEqual({ dark, light })
    }
  })

  it('builds the public graph with all AI links resolved', () => {
    const content = loadFixtureContent()
    expect(content.sections.ai.es.method[0]?.tech).toEqual(aiCopy.es.method[0]?.tech)
    expect(content.technologies.filter(technology => technology.type === 'concept').map(technology => technology.name))
      .toEqual(expect.arrayContaining(['SDD', 'Acceptance criteria', 'Human-in-the-loop']))
  })
})
