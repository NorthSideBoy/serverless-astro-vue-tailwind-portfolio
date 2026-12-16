import type { Project, ProjectMedia } from '@/data/projects'
import type { Testimonial, IdentityProvider } from '@/data/testimonials'
import type { ExperienceEntry } from '@/data/experience'
import { asBoolean, asNumber, asRecord, asString, asStringArray, localized } from './shared'
import { dateValue, mediaUrl } from './format'
import { isImageFit } from '@/data/imageFit'
import { isImageFocus, isImageZoom } from '@/data/imageFocus'
import { projectPeriod } from '@/data/dateLabels'

type TechnologyResolver = (id: string) => string

function safeMedia(data: Record<string, unknown>, id: string): ProjectMedia {
  const media = asRecord(data.media)
  const type = media.type
  if (type === 'cover') {
    const dark = asString(media.dark)
    const light = asString(media.light)
    const alt = localized(media.alt)
    if (light && dark) {
      return {
        type: 'cover',
        dark: mediaUrl(dark),
        light: mediaUrl(light),
        alt: { es: alt.es || alt.en || id, en: alt.en || alt.es || id },
        width: asNumber(media.width) ?? 1600,
        height: asNumber(media.height) ?? 1000,
        ...(isImageFit(media.fit) ? { fit: media.fit } : {}),
        ...(isImageFocus(media.focus) ? { focus: media.focus } : {}),
        ...(isImageZoom(media.zoom) ? { zoom: media.zoom } : {}),
        ...(isImageFocus(media.darkFocus) ? { darkFocus: media.darkFocus } : {}),
        ...(isImageZoom(media.darkZoom) ? { darkZoom: media.darkZoom } : {}),
      }
    }
  }
  if (type === 'logo') {
    const src = asString(media.src)
    if (src) {
      return {
        type: 'logo',
        src: mediaUrl(src),
        width: asNumber(media.width) ?? 240,
        height: asNumber(media.height) ?? 240,
        ...(isImageFit(media.fit) ? { fit: media.fit } : {}),
        ...(isImageFocus(media.focus) ? { focus: media.focus } : {}),
        ...(isImageZoom(media.zoom) ? { zoom: media.zoom } : {}),
      }
    }
  }
  return {
    type: 'monogram',
    label: asString(media.label) || '··',
  }
}

/**
 * Build a public project model from an editor draft. It is deliberately
 * forgiving: an incomplete draft still renders a useful preview instead of
 * throwing while the user is typing.
 */
export function previewProject(
  data: Record<string, unknown>,
  resolveTechnology: TechnologyResolver,
): Project {
  const id = asString(data.id) || '00000000-0000-4000-8000-000000000000'
  const now = new Date().toISOString()
  const title = localized(data.title)
  const summary = localized(data.summary)
  const description = localized(data.description)
  const context = localized(data.context)
  const role = localized(data.role)
  const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/
  const startMonth = asString(data.startMonth)
  const rawEndMonth = data.endMonth === null || data.endMonth === undefined ? null : asString(data.endMonth)
  const endMonth = rawEndMonth && monthPattern.test(rawEndMonth) ? rawEndMonth : null
  const period = monthPattern.test(startMonth) ? projectPeriod(startMonth, endMonth) : null
  const tech = Array.isArray(data.tech)
    ? data.tech.flatMap((item) => {
        const id = asString(asRecord(item).id)
        return id ? [resolveTechnology(id)] : []
      })
    : []
  const links = Array.isArray(data.links)
    ? data.links.flatMap((item) => {
        const link = asRecord(item)
        const href = asString(link.href)
        const label = localized(link.label)
        if (!href) return []
        return [{
          href,
          label: { es: label.es || label.en || href, en: label.en || label.es || href },
        }]
      })
    : []
  const repos = Array.isArray(data.repos)
    ? data.repos.flatMap((item) => {
        const repo = asRecord(item)
        const href = asString(repo.href)
        const name = asString(repo.name)
        if (!href) return []
        return [{ name: name || href, href }]
      })
    : []

  return {
    id,
    schemaVersion: 2,
    createdAt: asString(data.createdAt) || now,
    updatedAt: asString(data.updatedAt) || now,
    order: asNumber(data.order) ?? 0,
    title: { es: title.es || title.en || 'Proyecto sin título', en: title.en || title.es || 'Proyecto sin título' },
    summary: { es: summary.es || summary.en || '', en: summary.en || summary.es || '' },
    ...(description.es || description.en ? { description } : {}),
    collaboration: asBoolean(data.collaboration),
    featured: asBoolean(data.featured),
    visibility: data.visibility === 'private' ? 'private' : 'public',
    context: { es: context.es || context.en || '', en: context.en || context.es || '' },
    experienceIds: asStringArray(data.experienceIds),
    ...(role.es || role.en ? { role } : {}),
    ...(monthPattern.test(startMonth)
      ? { startMonth, ...(data.endMonth === undefined ? {} : { endMonth }) }
      : {}),
    ...(period ? { period } : {}),
    ...(Array.isArray(data.platforms) ? { platforms: asStringArray(data.platforms) } : {}),
    tech,
    media: safeMedia(data, title.es || title.en || id),
    links,
    ...(asString(data.code) ? { code: asString(data.code) } : {}),
    ...(repos.length ? { repos } : {}),
    ...(asString(data.meta) ? { meta: asString(data.meta) } : {}),
  }
}

export function previewTestimonial(data: Record<string, unknown>, id: string): Testimonial {
  const author = asRecord(data.author)
  const provider = author.provider === 'Microsoft' || author.provider === 'GitHub'
    ? author.provider as IdentityProvider
    : 'Google' as IdentityProvider
  const created = dateValue(data.createdAt)
  const name = asString(author.name) || 'Autor sin nombre'
  return {
    anchorId: asString(data.anchorId) || `review-${id.slice(0, 32)}`,
    locale: data.locale === 'en' ? 'en' : 'es',
    author: {
      provider,
      name,
      email: asString(author.email),
      photo: data.source === 'editorial'
        ? (asString(author.photo) ? mediaUrl(asString(author.photo)) : asString(author.photoUrl) || null)
        : asString(author.photoUrl) || null,
      ...(data.source === 'editorial' && isImageFocus(author.photoFocus) ? { photoFocus: author.photoFocus } : {}),
      ...(data.source === 'editorial' && isImageZoom(author.photoZoom) ? { photoZoom: author.photoZoom } : {}),
      initials: name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || '··',
      roles: asStringArray(author.roles),
    },
    quote: asString(data.quote) || 'El testimonio todavía está vacío.',
    experienceIds: asStringArray(data.experienceIds),
    projectIds: asStringArray(data.projectIds),
    createdAt: (created ?? new Date(0)).toISOString(),
  }
}

export function previewExperiences(records: readonly { id: string; data: Record<string, unknown> }[]): ExperienceEntry[] {
  return records.map((row) => {
    const data = row.data
    const location = localized(data.location)
    const summary = localized(data.summary)
    return {
      id: row.id,
      schemaVersion: 2,
      createdAt: asString(data.createdAt) || new Date().toISOString(),
      updatedAt: asString(data.updatedAt) || new Date().toISOString(),
      order: asNumber(data.order) ?? 0,
      org: asString(data.org) || row.id,
      role: asString(data.role),
      location: { es: location.es || location.en || '', en: location.en || location.es || '' },
      summary: { es: summary.es || summary.en || '', en: summary.en || summary.es || '' },
      bullets: {
        es: asStringArray(asRecord(data.bullets).es),
        en: asStringArray(asRecord(data.bullets).en),
      },
      tech: [],
      startMonth: asString(data.startMonth) || '2020-01',
      endMonth: data.endMonth === null ? null : asString(data.endMonth) || null,
      period: { es: '', en: '' },
    }
  })
}
