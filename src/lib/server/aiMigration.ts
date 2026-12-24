import { aiCopy, aiProfile } from '@/data/aiContent'
import { aiStackGroup, aiStackGroupId, aiStackTools } from '@/data/aiStack'
import { legacyDefaultRole, previousAiRole } from '@/data/identity'
import type { ContentGraph } from '@/data/schemas/graph'
import { parseCollection } from '@/data/schemas/registry'
import type { SiteSectionDocument } from '@/data/schemas/siteSection'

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
  const groupExists = source.stackGroups.some(row => row.id === aiStackGroupId)
  const start = next(source.technologies)
  const additions = aiStackTools.filter(tool =>
    !source.technologies.some(item => item.name.toLowerCase() === tool.name.toLowerCase()))
  const group = {
    ...meta(aiStackGroupId), order: next(source.stackGroups),
    name: aiStackGroup.name,
    description: aiStackGroup.description,
  }
  const siteSections = hasAi ? source.siteSections : parseCollection('siteSections', [
    ...source.siteSections.map(enrich),
    { ...meta('5f3ae232-bb19-4494-bda1-0a3be8837f24'), sectionId: 'ai', copy: aiCopy },
  ])
  const isLegacyRole = (role: { es: string; en: string }) =>
    (role.es === legacyDefaultRole && role.en === legacyDefaultRole) ||
    (role.es === previousAiRole && role.en === previousAiRole)
  const mappedSettings = source.siteSettings.map(row => isLegacyRole(row.identity.role)
    ? { ...row, identity: { ...row.identity, role: aiProfile.role } } : row)
  const siteSettings = mappedSettings.every((row, index) => row === source.siteSettings[index])
    ? source.siteSettings : mappedSettings
  const stackGroups = !groupExists && additions.length
    ? parseCollection('stackGroups', [...source.stackGroups, group]) : source.stackGroups
  const technologies = additions.length ? parseCollection('technologies', [
    ...source.technologies,
    ...additions.map((tool, index) => ({
      ...meta(tool.id), type: 'technology', name: tool.name, icon: tool.icon, href: tool.href,
      tag: tool.tag, order: start + index, stackGroupId: aiStackGroupId, hoverColor: tool.hoverColor,
    })),
  ]) : source.technologies
  if (siteSections === source.siteSections && siteSettings === source.siteSettings &&
      stackGroups === source.stackGroups && technologies === source.technologies) return source
  return { siteSections, siteSettings, stackGroups, technologies }
}
