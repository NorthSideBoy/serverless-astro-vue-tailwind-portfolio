import { describe, expect, it } from 'vitest'
import { aiCopy, aiProfile } from '../src/data/aiContent'
import { aiConceptLinks, aiMethodLinkPlan } from '../src/data/aiMethodLinks'
import { aiStackGroupId, aiStackTools } from '../src/data/aiStack'
import { normalizeLegacyEditorialDocument } from '../src/data/schemas/legacy'
import { parseCollection } from '../src/data/schemas/registry'
import { siteSectionPayloadSchema } from '../src/data/schemas/siteSection'
import { withAiChapter } from '../src/lib/server/aiMigration'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { resolveTechnologyIcon } from '../src/lib/server/techIcons'

describe('AI chapter', () => {
  it('adds the AI profile once and preserves editorial overrides', () => {
    const before = {
      siteSettings: parseCollection('siteSettings', fixtureDocuments.siteSettings),
      siteSections: parseCollection('siteSections', fixtureDocuments.siteSections.filter(row => row.sectionId !== 'ai')),
      stackGroups: parseCollection('stackGroups', fixtureDocuments.stackGroups.filter(row => row.id !== aiStackGroupId)),
      technologies: parseCollection('technologies', fixtureDocuments.technologies.filter(row => row.stackGroupId !== aiStackGroupId)),
    }
    const after = withAiChapter(before)
    expect(withAiChapter(after)).toBe(after)
    expect(before.siteSections).toHaveLength(12)
    expect(after.siteSettings[0]?.identity.role).toBe(aiProfile.role)
    expect(after.siteSections.find(row => row.sectionId === 'hero')?.copy.es.statement).toEqual([{ type: 'text', text: 'Fixture statement' }])
    expect(after.siteSections.find(row => row.sectionId === 'skills')?.copy.es.practices).toHaveLength(4)
    const section = after.siteSections.find(row => row.sectionId === 'ai')!
    expect(section.copy).toEqual(aiCopy)
    expect(siteSectionPayloadSchema.safeParse({ sectionId: section.sectionId, copy: section.copy }).success).toBe(true)
    expect(section.copy.es.method).toHaveLength(6)
    expect('tools' in section.copy.es).toBe(false)
    expect(section.copy.es.integrations.every(item => item.description.length)).toBe(true)
    const group = after.stackGroups.at(-1)!
    const aiTools = after.technologies.filter(item => item.stackGroupId === group.id)
    expect(aiTools).toHaveLength(12)
    expect(new Set(after.technologies.map(row => row.order)).size).toBe(after.technologies.length)
    expect(aiTools.map(item => item.name)).toEqual(expect.arrayContaining([
      'OpenCode', 'Claude Code', 'DeepSeek', 'DeepSeek Harness',
    ]))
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
    expect(aiTools.every(tool => tool.hoverColor?.dark && tool.hoverColor.light)).toBe(true)
  })

  it('adds the AI stack category to an existing AI chapter without touching its copy', () => {
    const source = {
      siteSettings: parseCollection('siteSettings', fixtureDocuments.siteSettings),
      siteSections: parseCollection('siteSections', fixtureDocuments.siteSections),
      stackGroups: parseCollection('stackGroups', fixtureDocuments.stackGroups.filter(row => row.id !== aiStackGroupId)),
      technologies: parseCollection('technologies', fixtureDocuments.technologies.filter(row => row.stackGroupId !== aiStackGroupId)),
    }
    const after = withAiChapter(source)
    expect(after.siteSections).toBe(source.siteSections)
    expect(after.siteSettings[0]?.identity.role).toEqual({
      es: 'BACKEND-LEANING FULL STACK DEVELOPER · Impulsado por IA',
      en: 'BACKEND-LEANING FULL STACK DEVELOPER · AI-Powered',
    })
    expect(after.stackGroups).toHaveLength(2)
    expect(after.stackGroups[1]?.name.es).toBe('INTELIGENCIA ARTIFICIAL')
    expect(after.technologies).toHaveLength(source.technologies.length + 12)
    expect(withAiChapter(after)).toBe(after)
  })

  it('resolves every method-card link from stack tools or authored concepts', () => {
    const toolNames = new Set<string>(aiStackTools.map(tool => tool.name))
    const keys = aiMethodLinkPlan.flat()
    expect(keys).toContain('sdd')
    expect(keys).toContain('OpenCode')
    expect(keys).toContain('LM Studio')
    for (const key of keys) {
      const target = aiConceptLinks[key]?.href ?? aiStackTools.find(tool => tool.name === key)?.href
      expect(target, key).toMatch(/^https:\/\//)
      if (!toolNames.has(key)) expect(aiConceptLinks[key], key).toBeDefined()
    }
    expect(new Set(keys).size).toBe(keys.length)
    expect(aiMethodLinkPlan).toHaveLength(6)
  })

  it('drops the retired AI tool list while reading older stored copy', () => {
    const section = fixtureDocuments.siteSections.find(row => row.sectionId === 'ai')!
    const copy = structuredClone(section.copy) as Record<string, any>
    copy.es.tools = [{ label: 'Agentes', items: ['OpenCode'] }]
    copy.es.toolsTitle = 'Herramientas antiguas'
    const normalized = normalizeLegacyEditorialDocument('siteSections', { ...section, copy }) as Record<string, any>
    expect(normalized.copy.es.tools).toBeUndefined()
    expect(normalized.copy.es.toolsTitle).toBeUndefined()
    expect(sectionPayload({ sectionId: 'ai', copy: normalized.copy }).success).toBe(true)
  })
})

function sectionPayload(value: unknown) {
  return siteSectionPayloadSchema.safeParse(value)
}
