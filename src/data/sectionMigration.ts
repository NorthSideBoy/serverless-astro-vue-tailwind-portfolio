import { sectionCopySchemas, sectionIds, siteSectionPayloadSchema, type SectionId } from '@/data/schemas/siteSection'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import { siteSettingsPayloadSchema, type SiteSettingsPayload } from '@/data/schemas/siteSettings'
import {
  isProseBlocks,
  isRichText,
  paragraphsToBlocks,
  plainToInline,
  type SectionInlineNode,
  type SectionProseBlock,
} from '@/data/schemas/sectionProse'
import { sectionSeeds, settingsSeed } from '@/data/sectionSeeds'

export type SectionMigrationResult = {
  sectionId: SectionId
  data: Record<string, unknown>
}

export function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function rich(value: unknown, fallback: SectionInlineNode[]): SectionInlineNode[] {
  if (isRichText(value)) return value
  if (typeof value === 'string') return plainToInline(value)
  return fallback
}

function prose(
  value: unknown,
  legacyParagraphs: unknown,
  fallback: SectionProseBlock[],
): SectionProseBlock[] {
  if (isProseBlocks(value)) return value
  if (Array.isArray(legacyParagraphs)) {
    return paragraphsToBlocks(legacyParagraphs.map(String))
  }
  return fallback
}

function header(copy: Record<string, any>, seed: Record<string, any>) {
  return {
    eyebrow: String(copy.eyebrow ?? seed.eyebrow),
    title: String(copy.title ?? seed.title),
    lead: rich(copy.lead, seed.lead),
  }
}

export function buildSectionDocument(
  id: SectionId,
  existing: Record<string, any> | null,
): SectionMigrationResult {
  // Current documents may intentionally omit content. Preserve those choices.
  const seed = sectionSeeds[id] as Record<'es' | 'en', Record<string, any>>
  const payload = normalizeLegacyEditorialDocument('siteSections', { sectionId: id, copy: existing?.copy })
  const currentDocument = siteSectionPayloadSchema.safeParse(payload)
  if (currentDocument.success) {
    const data = currentDocument.data
    if (data.sectionId === 'blog' || data.sectionId === 'projects') {
      for (const lang of ['es', 'en'] as const) {
        if (existing?.copy[lang].index.eyebrow === undefined) data.copy[lang].index.eyebrow = seed[lang].index.eyebrow
      }
    }
    return { sectionId: id, data }
  }
  // Never send an invalid modern document through the lossy legacy converter.
  const previous = isRecord(payload.copy) ? payload.copy : {}
  const modern = Object.values(previous).some(locale => isRecord(locale) && 'hidden' in locale)
  if (modern) {
    throw new Error(`siteSections/${id}: ${currentDocument.error.message}`)
  }
  const copy: Record<string, unknown> = {}

  for (const locale of ['es', 'en'] as const) {
    const current = isRecord(previous[locale]) ? previous[locale] : {}
    const base = seed[locale]

    if (id === 'hero') {
      copy[locale] = {
        eyebrow: String(current.eyebrow ?? base.eyebrow),
        statement: rich(current.statement, base.statement),
        stats: Array.isArray(current.stats) ? current.stats : base.stats,
      }
    } else if (id === 'about') {
      copy[locale] = {
        eyebrow: String(current.eyebrow ?? base.eyebrow),
        title: String(current.title ?? base.title),
        body: prose(current.body, current.paragraphs, base.body),
        facts: Array.isArray(current.facts) ? current.facts : base.facts,
        roles: Array.isArray(current.roles)
          ? current.roles.map((role: Record<string, any>, index: number) => ({
            title: String(role.title ?? base.roles[index]?.title ?? ''),
            description: rich(role.description, base.roles[index]?.description ?? []),
          }))
          : base.roles,
      }
    } else if (id === 'services') {
      copy[locale] = {
        ...header(current, base),
        primaryLabel: String(current.primaryLabel ?? base.primaryLabel),
        complementaryLabel: String(current.complementaryLabel ?? base.complementaryLabel),
        ctaAction: String(current.ctaAction ?? base.ctaAction),
        primary: Array.isArray(current.primary)
          ? current.primary.map((item: Record<string, any>, index: number) => ({
            title: String(item.title ?? base.primary[index]?.title ?? ''),
            description: rich(item.description, base.primary[index]?.description ?? []),
            scope: Array.isArray(item.scope) ? item.scope.map(String) : base.primary[index]?.scope ?? [],
          }))
          : base.primary,
        complementary: Array.isArray(current.complementary)
          ? current.complementary.map((item: Record<string, any>, index: number) => ({
            title: String(item.title ?? base.complementary[index]?.title ?? ''),
            description: rich(item.description, base.complementary[index]?.description ?? []),
            scope: Array.isArray(item.scope) ? item.scope.map(String) : base.complementary[index]?.scope ?? [],
          }))
          : base.complementary,
      }
    } else if (id === 'skills') {
      copy[locale] = {
        ...header(current, base),
        areas: Array.isArray(current.areas)
          ? current.areas.map((area: Record<string, any>, index: number) => ({
            label: String(area.label ?? base.areas[index]?.label ?? ''),
            detail: String(area.detail ?? base.areas[index]?.detail ?? ''),
            decision: String(area.decision ?? base.areas[index]?.decision ?? ''),
            what: rich(area.what, base.areas[index]?.what ?? []),
          }))
          : base.areas,
        practices: Array.isArray(current.practices)
          ? current.practices.map((practice: Record<string, any>, index: number) => ({
            label: String(practice.label ?? base.practices[index]?.label ?? ''),
            what: rich(practice.what, base.practices[index]?.what ?? []),
          }))
          : base.practices,
      }
    } else if (id === 'projects') {
      const currentMore = isRecord(current.more) ? current.more : null
      const legacyMore = currentMore ?? {
        eyebrow: current.moreEyebrow,
        title: current.moreTitle,
        lead: current.moreLead,
      }
      const currentIndex = isRecord(current.index) ? current.index : null
      copy[locale] = {
        ...header(current, base),
        more: {
          eyebrow: String(legacyMore.eyebrow ?? base.more.eyebrow),
          title: String(legacyMore.title ?? base.more.title),
          lead: rich(legacyMore.lead, base.more.lead),
        },
        index: {
          eyebrow: String(currentIndex?.eyebrow ?? base.index.eyebrow),
          title: String(currentIndex?.title ?? base.index.title),
          lead: rich(currentIndex?.lead, base.index.lead),
          meta: {
            title: String(currentIndex?.meta?.title ?? base.index.meta.title),
            description: String(currentIndex?.meta?.description ?? base.index.meta.description),
          },
        },
      }
    } else if (id === 'blog') {
      const currentIndex = isRecord(current.index) ? current.index : null
      copy[locale] = {
        ...header(current, base),
        index: {
          eyebrow: String(currentIndex?.eyebrow ?? base.index.eyebrow),
          title: String(currentIndex?.title ?? base.index.title),
          lead: rich(currentIndex?.lead, base.index.lead),
          meta: {
            title: String(currentIndex?.meta?.title ?? base.index.meta.title),
            description: String(currentIndex?.meta?.description ?? base.index.meta.description),
          },
        },
      }
    } else if (id === 'experience') {
      const cvAction = sectionCopySchemas.experience.shape.cvAction.safeParse(current.cvAction).data
      const cvFile = sectionCopySchemas.experience.shape.cvFile.safeParse(current.cvFile).data
      copy[locale] = {
        ...header(current, base),
        ...(cvAction !== undefined ? { cvAction } : {}),
        ...(cvFile !== undefined ? { cvFile } : {}),
      }
    } else if (id === 'contact') {
      copy[locale] = {
        ...header(current, base),
        question: String(current.question ?? base.question),
        paragraph: rich(current.paragraph, base.paragraph),
        badges: Array.isArray(current.badges)
          ? current.badges.map(String)
          : [...base.badges],
      }
    } else {
      copy[locale] = header(current, base)
    }
  }

  const parsed = siteSectionPayloadSchema.safeParse({ sectionId: id, copy })
  if (!parsed.success) {
    throw new Error(
      `siteSections/${id}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    )
  }
  return { sectionId: id, data: parsed.data as Record<string, unknown> }
}

export function buildSettingsDocument(
  existing: Record<string, any> | null,
  blogAuthor: Record<string, any> | null,
): SiteSettingsPayload {
  const source = existing ?? clone(settingsSeed)
  if (blogAuthor && (!existing || !source.author)) source.author = blogAuthor
  const { id: _id, slug: _slug, schemaVersion: _version, createdAt: _createdAt, updatedAt: _updatedAt, ...payload } = source as Record<string, any>
  const parsed = siteSettingsPayloadSchema.safeParse(payload)
  if (!parsed.success) {
    throw new Error(
      `siteSettings: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    )
  }
  return parsed.data
}

export function changedTopLevelKeys(
  before: Record<string, any> | null,
  after: Record<string, any>,
): string[] {
  if (!before) return ['(nuevo)']
  const keys = new Set([...Object.keys(before), ...Object.keys(after)])
  return [...keys].filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
}

export function buildDesiredContent(
  existingSections: Record<string, any>[],
  existingSettings: Record<string, any> | null,
) {
  const bySectionId = new Map(existingSections.map((row) => [row.sectionId ?? row.slug, row]))
  const blogAuthor = isRecord(bySectionId.get('blog')?.author) ? bySectionId.get('blog')!.author : null
  return {
    sections: sectionIds.map((id) => {
      const existing = bySectionId.get(id)
      return buildSectionDocument(id, isRecord(existing) ? existing : null)
    }),
    settings: buildSettingsDocument(existingSettings, blogAuthor),
  }
}
