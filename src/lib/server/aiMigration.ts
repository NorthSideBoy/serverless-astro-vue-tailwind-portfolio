import { aiCopy, aiProfile } from '@/data/aiContent'
import type { ContentGraph } from '@/data/schemas/graph'
import { parseCollection } from '@/data/schemas/registry'
import type { SiteSectionDocument } from '@/data/schemas/siteSection'

const groupId = '714a5781-5e17-4ffe-802c-664c6cad8b5b'
const tools = [
  ['b14ed9d0-3c1b-411a-907f-5520dc88ea3e', 'OpenCode', 'opencode', 'https://opencode.ai/', 'Agente', 'Agent', '#e6eef2', '#111820'],
  ['e2bd2f76-fdb2-4eda-8b62-d52c5be20e1f', 'Claude Code', 'claudecode', 'https://claude.com/product/claude-code', 'Agente', 'Agent', '#d97757', '#b24d2a'],
  ['51d07ffc-b349-4290-af0b-04ff319c37d3', 'Codex', 'lucide:terminal', 'https://openai.com/codex/', 'Agente', 'Agent', '#e6eef2', '#111820'],
  ['e85939d5-b2b0-4b3b-8ffd-3880de3389aa', 'DeepSeek Harness', 'deepseek', 'https://www.deepseek.com/en/harness/', 'Agente', 'Agent', '#5786fe', '#2857c7'],
  ['13845f8c-97f8-47df-a1bb-41c5e8c618c5', 'OpenAI', 'lucide:layers', 'https://openai.com/', 'Modelos', 'Models', '#e6eef2', '#111820'],
  ['821bf3c4-6a31-47b2-89ed-9d2c132f5386', 'Anthropic', 'anthropic', 'https://www.anthropic.com/', 'Modelos', 'Models', '#e6ded3', '#191919'],
  ['1c1efebf-a70c-4c2f-8032-ca18f8d9d081', 'Google Gemini', 'googlegemini', 'https://ai.google.dev/', 'Modelos', 'Models', '#8e75b2', '#65498f'],
  ['383f0f4f-fb50-4ce6-9e7a-12dedf4cc5d6', 'DeepSeek', 'deepseek', 'https://www.deepseek.com/', 'Modelos', 'Models', '#5786fe', '#2857c7'],
  ['43e8250d-e6ef-41eb-9888-26170dbe7e06', 'OpenRouter', 'openrouter', 'https://openrouter.ai/', 'Acceso a modelos', 'Model routing', '#94a3b8', '#475569'],
  ['f28dcbdc-da7c-46ba-b238-f2a33f68f499', 'Ollama', 'ollama', 'https://ollama.com/', 'Inferencia local', 'Local inference', '#e6eef2', '#111820'],
  ['3f8de369-0d83-4dfa-bf74-04113eba492e', 'LM Studio', 'lmstudio', 'https://lmstudio.ai/', 'Inferencia local', 'Local inference', '#e6eef2', '#111820'],
  ['03edc8be-9a19-46b3-9a17-3db973310643', 'MCP', 'modelcontextprotocol', 'https://modelcontextprotocol.io/', 'Protocolo', 'Protocol', '#e6eef2', '#111820'],
] as const

const original = { es: 'Crearé tu próxima solución tecnológica.', en: "I'll build your next tech solution." }
function enrich(section: SiteSectionDocument): SiteSectionDocument {
  if (!['hero', 'about', 'services', 'skills'].includes(section.sectionId)) return section
  // Only clone the editorial body. Firestore timestamps must keep their prototypes.
  const doc = { ...section, copy: structuredClone(section.copy) } as SiteSectionDocument
  for (const lang of ['es', 'en'] as const) {
    const profile = aiProfile[lang]
    if (doc.sectionId === 'hero') {
      const { statement } = doc.copy[lang]
      if (statement.length === 1 && statement[0]?.type === 'text' && statement[0].text === original[lang]) {
        doc.copy[lang].statement = profile.statement
      }
    }
    if (doc.sectionId === 'about') {
      const { body } = doc.copy[lang]
      if (body.length < 12 && !body.some(block => block.type === 'paragraph' &&
        block.segments.some(node => node.type === 'text' && node.text === profile.bio))) {
        body.splice(Math.min(2, body.length), 0, { type: 'paragraph', segments: [{ type: 'text', text: profile.bio }] })
      }
    }
    if (doc.sectionId === 'services') {
      const { primary } = doc.copy[lang]
      if (primary.length < 6 && !primary.some(item => item.title === profile.service.title)) primary.push(profile.service)
    }
    if (doc.sectionId === 'skills') {
      const { practices } = doc.copy[lang]
      if (practices.length < 4 && !practices.some(item => item.label === profile.practice.label)) practices.push(profile.practice)
    }
  }
  return doc
}

export type AiCollections = Pick<ContentGraph, 'siteSettings' | 'siteSections' | 'technologies' | 'stackGroups'>

/** The public build and the opt-in CMS migration use the same pre-migration projection. */
export function withAiChapter(source: AiCollections): AiCollections {
  const meta = (id: string) => ({
    id, schemaVersion: 2, createdAt: '2026-12-24T00:00:00.000Z', updatedAt: '2026-12-24T00:00:00.000Z',
  })
  const next = (rows: { order: number }[]) => Math.max(-1, ...rows.map(row => row.order)) + 1
  const hasAi = source.siteSections.some(section => section.sectionId === 'ai')
  const groupExists = source.stackGroups.some(row => row.id === groupId)
  const start = next(source.technologies)
  const additions = tools.filter(([, name]) =>
    !source.technologies.some(item => item.name.toLowerCase() === name.toLowerCase()))
  const group = {
    ...meta(groupId), order: next(source.stackGroups),
    name: { es: 'INTELIGENCIA ARTIFICIAL', en: 'ARTIFICIAL INTELLIGENCE' },
    description: { es: 'Agentes, modelos y herramientas de IA.', en: 'AI agents, models and tools.' },
  }
  const siteSections = hasAi ? source.siteSections : parseCollection('siteSections', [
    ...source.siteSections.map(enrich),
    { ...meta('5f3ae232-bb19-4494-bda1-0a3be8837f24'), sectionId: 'ai', copy: aiCopy },
  ])
  const siteSettings = hasAi ? source.siteSettings
    : source.siteSettings.map(row => row.identity.role === 'BACKEND-LEANING FULL STACK DEVELOPER'
      ? { ...row, identity: { ...row.identity, role: aiProfile.role } } : row)
  const stackGroups = !groupExists && additions.length
    ? parseCollection('stackGroups', [...source.stackGroups, group]) : source.stackGroups
  const technologies = additions.length ? parseCollection('technologies', [
    ...source.technologies,
    ...additions.map(([id, name, icon, href, es, en, dark, light], index) => ({
      ...meta(id), type: 'technology', name, icon, href, tag: { es, en },
      order: start + index, stackGroupId: groupId, hoverColor: { dark, light },
    })),
  ]) : source.technologies
  if (siteSections === source.siteSections && siteSettings === source.siteSettings &&
      stackGroups === source.stackGroups && technologies === source.technologies) return source
  return { siteSections, siteSettings, stackGroups, technologies }
}
