import { sectionIds, siteSectionSchema, type SectionId } from '@/data/schemas/siteSection'
import { siteSettingsSchema, type SiteSettings } from '@/data/schemas/siteSettings'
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
  id: SectionId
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
  const seed = sectionSeeds[id] as Record<'es' | 'en', Record<string, any>>
  const copy: Record<string, unknown> = {}

  for (const locale of ['es', 'en'] as const) {
    const current = isRecord(existing?.copy?.[locale]) ? existing!.copy[locale] : {}
    const base = seed[locale]

    if (id === 'hero') {
      copy[locale] = {
        eyebrow: String(current.eyebrow ?? base.eyebrow),
        statement: rich(current.statement, base.statement),
        primary: String(current.primary ?? base.primary),
        secondary: String(current.secondary ?? base.secondary),
        stats: Array.isArray(current.stats) ? current.stats : base.stats,
      }
    } else if (id === 'about') {
      const legacyTitle = String(current.title ?? base.title)
      const [titleLead, ...titleRest] = legacyTitle.split(',')
      copy[locale] = {
        eyebrow: String(current.eyebrow ?? base.eyebrow),
        title: current.titleAccent ? legacyTitle : titleLead.trim(),
        titleAccent: String(current.titleAccent ?? (titleRest.join(',').trim() || base.titleAccent)),
        recordLabel: String(current.recordLabel ?? base.recordLabel),
        body: prose(current.body, current.paragraphs, base.body),
        facts: Array.isArray(current.facts) ? current.facts : base.facts,
        rolesLabel: String(current.rolesLabel ?? base.rolesLabel),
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
        areasLabel: String(current.areasLabel ?? base.areasLabel),
        areasAction: String(current.areasAction ?? base.areasAction),
        practicesLabel: String(current.practicesLabel ?? base.practicesLabel),
        closeAction: String(current.closeAction ?? base.closeAction),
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
    } else if (id === 'stack') {
      copy[locale] = {
        ...header(current, base),
        technologiesLabel: String(current.technologiesLabel ?? base.technologiesLabel),
        areasLabel: String(current.areasLabel ?? base.areasLabel),
        coreLabel: String(current.coreLabel ?? base.coreLabel),
      }
    } else if (id === 'experience') {
      copy[locale] = {
        ...header(current, base),
        cv: String(current.cv ?? base.cv),
        reviewLabel: String(current.reviewLabel ?? base.reviewLabel),
        reviewsLabel: String(current.reviewsLabel ?? base.reviewsLabel),
        projectLabel: String(current.projectLabel ?? base.projectLabel),
        projectsLabel: String(current.projectsLabel ?? base.projectsLabel),
      }
    } else if (id === 'contact') {
      copy[locale] = {
        ...header(current, base),
        question: String(current.question ?? base.question),
        paragraph: rich(current.paragraph, base.paragraph),
        badges: Array.isArray(current.badges) && current.badges.length
          ? current.badges.map(String)
          : [...base.badges],
      }
    } else {
      copy[locale] = header(current, base)
    }
  }

  const parsed = siteSectionSchema.safeParse({ id, copy })
  if (!parsed.success) {
    throw new Error(
      `siteSections/${id}: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
    )
  }
  return { id, data: parsed.data as Record<string, unknown> }
}

export function buildSettingsDocument(
  existing: Record<string, any> | null,
  blogAuthor: Record<string, any> | null,
): SiteSettings {
  const source = existing ?? clone(settingsSeed)
  if (blogAuthor && (!existing || !source.author)) source.author = blogAuthor
  const parsed = siteSettingsSchema.safeParse(source)
  if (!parsed.success) {
    throw new Error(
      `siteSettings/main: ${parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}`,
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
  const byId = new Map(existingSections.map((row) => [row.id, row]))
  const blogAuthor = isRecord(byId.get('blog')?.author) ? byId.get('blog')!.author : null
  return {
    sections: sectionIds.map((id) => {
      const existing = byId.get(id)
      return buildSectionDocument(id, isRecord(existing) ? existing : null)
    }),
    settings: buildSettingsDocument(existingSettings, blogAuthor),
  }
}
