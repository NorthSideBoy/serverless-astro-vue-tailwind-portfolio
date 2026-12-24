import { sectionCopySchemas, type SectionId } from '@/data/schemas/siteSection'
import {
  isProseBlocks,
  isRichText,
  paragraphsToBlocks,
  plainToInline,
  type SectionInlineNode,
  type SectionProseBlock,
} from '@/data/schemas/sectionProse'

export type LegacyRecord = Record<string, unknown>

export function asLegacyRecord(value: unknown): LegacyRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    ? value as LegacyRecord
    : {}
}

function literal(value: unknown, fallback: unknown): string {
  return String(value ?? fallback ?? '')
}

function rich(value: unknown, fallback: unknown): SectionInlineNode[] {
  if (isRichText(value)) return value
  if (typeof value === 'string') return plainToInline(value)
  return Array.isArray(fallback) ? fallback as SectionInlineNode[] : []
}

function prose(value: unknown, legacyParagraphs: unknown, fallback: unknown): SectionProseBlock[] {
  if (isProseBlocks(value)) return value
  if (Array.isArray(legacyParagraphs)) return paragraphsToBlocks(legacyParagraphs.map(String))
  return Array.isArray(fallback) ? fallback as SectionProseBlock[] : []
}

function header(copy: LegacyRecord, base: LegacyRecord) {
  return {
    eyebrow: literal(copy.eyebrow, base.eyebrow),
    title: literal(copy.title, base.title),
    lead: rich(copy.lead, base.lead),
  }
}

function roles(copy: LegacyRecord, base: LegacyRecord): unknown[] {
  if (!Array.isArray(copy.roles)) return Array.isArray(base.roles) ? base.roles : []
  const fallbackRoles = Array.isArray(base.roles) ? base.roles : []
  return copy.roles.map((entry, index) => {
    const role = asLegacyRecord(entry)
    const fallback = asLegacyRecord(fallbackRoles[index])
    return {
      title: literal(role.title, fallback.title),
      description: rich(role.description, fallback.description),
    }
  })
}

function serviceItems(current: unknown, fallback: unknown): unknown[] {
  if (!Array.isArray(current)) return Array.isArray(fallback) ? fallback : []
  const fallbackItems = Array.isArray(fallback) ? fallback : []
  return current.map((entry, index) => {
    const item = asLegacyRecord(entry)
    const base = asLegacyRecord(fallbackItems[index])
    return {
      title: literal(item.title, base.title),
      description: rich(item.description, base.description),
      scope: Array.isArray(item.scope)
        ? item.scope.map(String)
        : Array.isArray(base.scope) ? base.scope : [],
    }
  })
}

function areas(current: unknown, fallback: unknown): unknown[] {
  if (!Array.isArray(current)) return Array.isArray(fallback) ? fallback : []
  const fallbackItems = Array.isArray(fallback) ? fallback : []
  return current.map((entry, index) => {
    const area = asLegacyRecord(entry)
    const base = asLegacyRecord(fallbackItems[index])
    return {
      label: literal(area.label, base.label),
      detail: literal(area.detail, base.detail),
      decision: literal(area.decision, base.decision),
      what: rich(area.what, base.what),
    }
  })
}

function practices(current: unknown, fallback: unknown): unknown[] {
  if (!Array.isArray(current)) return Array.isArray(fallback) ? fallback : []
  const fallbackItems = Array.isArray(fallback) ? fallback : []
  return current.map((entry, index) => {
    const practice = asLegacyRecord(entry)
    const base = asLegacyRecord(fallbackItems[index])
    return {
      label: literal(practice.label, base.label),
      what: rich(practice.what, base.what),
    }
  })
}

function indexCopy(current: unknown, base: unknown) {
  const value = asLegacyRecord(current)
  const fallback = asLegacyRecord(base)
  const meta = asLegacyRecord(value.meta)
  const fallbackMeta = asLegacyRecord(fallback.meta)
  return {
    eyebrow: literal(value.eyebrow, fallback.eyebrow),
    title: literal(value.title, fallback.title),
    lead: rich(value.lead, fallback.lead),
    meta: {
      title: literal(meta.title, fallbackMeta.title),
      description: literal(meta.description, fallbackMeta.description),
    },
  }
}

export const sectionMigrationBuilders: Record<
  SectionId,
  (current: LegacyRecord, base: LegacyRecord) => LegacyRecord
> = {
  hero: (current, base) => ({
    eyebrow: literal(current.eyebrow, base.eyebrow),
    statement: rich(current.statement, base.statement),
    stats: Array.isArray(current.stats) ? current.stats : base.stats,
  }),
  about: (current, base) => ({
    eyebrow: literal(current.eyebrow, base.eyebrow),
    title: literal(current.title, base.title),
    body: prose(current.body, current.paragraphs, base.body),
    facts: Array.isArray(current.facts) ? current.facts : base.facts,
    roles: roles(current, base),
  }),
  services: (current, base) => ({
    ...header(current, base),
    primaryLabel: literal(current.primaryLabel, base.primaryLabel),
    complementaryLabel: literal(current.complementaryLabel, base.complementaryLabel),
    ctaAction: literal(current.ctaAction, base.ctaAction),
    primary: serviceItems(current.primary, base.primary),
    complementary: serviceItems(current.complementary, base.complementary),
  }),
  skills: (current, base) => ({
    ...header(current, base),
    areas: areas(current.areas, base.areas),
    practices: practices(current.practices, base.practices),
  }),
  stack: (current, base) => header(current, base),
  ai: (current, base) => ({ ...base, ...current }),
  experience: (current, base) => {
    const cvAction = sectionCopySchemas.experience.shape.cvAction.safeParse(current.cvAction).data
    const cvFile = sectionCopySchemas.experience.shape.cvFile.safeParse(current.cvFile).data
    return {
      ...header(current, base),
      ...(cvAction !== undefined ? { cvAction } : {}),
      ...(cvFile !== undefined ? { cvFile } : {}),
    }
  },
  projects: (current, base) => {
    const legacyMore = current.more && typeof current.more === 'object' && !Array.isArray(current.more)
      ? asLegacyRecord(current.more)
      : {
          eyebrow: current.moreEyebrow,
          title: current.moreTitle,
          lead: current.moreLead,
        }
    const baseMore = asLegacyRecord(base.more)
    return {
      ...header(current, base),
      more: {
        eyebrow: literal(legacyMore.eyebrow, baseMore.eyebrow),
        title: literal(legacyMore.title, baseMore.title),
        lead: rich(legacyMore.lead, baseMore.lead),
      },
      index: indexCopy(current.index, base.index),
    }
  },
  education: (current, base) => header(current, base),
  certifications: (current, base) => header(current, base),
  blog: (current, base) => ({
    ...header(current, base),
    index: indexCopy(current.index, base.index),
  }),
  reviews: (current, base) => header(current, base),
  contact: (current, base) => ({
    ...header(current, base),
    question: literal(current.question, base.question),
    paragraph: rich(current.paragraph, base.paragraph),
    badges: Array.isArray(current.badges)
      ? current.badges.map(String)
      : Array.isArray(base.badges) ? [...base.badges] : [],
  }),
}
