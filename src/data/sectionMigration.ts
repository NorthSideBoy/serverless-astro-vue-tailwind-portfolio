import { sectionIds, siteSectionPayloadSchema, type SectionId } from '@/data/schemas/siteSection'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import { siteSettingsPayloadSchema, type SiteSettingsPayload } from '@/data/schemas/siteSettings'
import { sectionSeeds, settingsSeed } from '@/data/sectionSeeds'
import {
  asLegacyRecord,
  sectionMigrationBuilders,
  type LegacyRecord,
} from './sectionMigrationBuilders'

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

type SeedCopy = { es: LegacyRecord; en: LegacyRecord }

function seedCopyFor(id: SectionId): SeedCopy {
  return sectionSeeds[id] as unknown as SeedCopy
}

export function buildSectionDocument(
  id: SectionId,
  existing: Record<string, any> | null,
): SectionMigrationResult {
  // Current documents may intentionally omit content. Preserve those choices.
  const seed = seedCopyFor(id)
  const payload = normalizeLegacyEditorialDocument('siteSections', { sectionId: id, copy: existing?.copy })
  const currentDocument = siteSectionPayloadSchema.safeParse(payload)
  if (currentDocument.success) {
    const data = currentDocument.data
    if (data.sectionId === 'blog' || data.sectionId === 'projects') {
      for (const lang of ['es', 'en'] as const) {
        if (existing?.copy[lang].index.eyebrow === undefined) {
          data.copy[lang].index.eyebrow = String(asLegacyRecord(seed[lang].index).eyebrow)
        }
      }
    }
    return { sectionId: id, data }
  }
  // Never send an invalid modern document through the lossy legacy converter.
  const previous = asLegacyRecord(payload.copy)
  const modern = Object.values(previous).some((locale) => isRecord(locale) && 'hidden' in locale)
  if (modern) {
    throw new Error(`siteSections/${id}: ${currentDocument.error.message}`)
  }

  const copy: Record<string, unknown> = {}
  const migrate = sectionMigrationBuilders[id]
  for (const locale of ['es', 'en'] as const) {
    const current = asLegacyRecord(previous[locale])
    copy[locale] = migrate(current, seed[locale])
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
