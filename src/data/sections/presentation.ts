import type { Locale } from '../content'
import type { SectionId, SiteSections } from '../schemas/siteSection'

/** Single public-safe source of the kanji seal for each fixed section. */
export const sectionSeals: Record<SectionId, string> = {
  hero: '零',
  about: '一',
  services: '二',
  skills: '三',
  stack: '四',
  ai: '五',
  experience: '六',
  projects: '七',
  education: '八',
  certifications: '九',
  blog: '十',
  reviews: '十一',
  contact: '十二',
}

const names: Record<SectionId, [string, string]> = {
  hero: ['Portada', 'Home'], about: ['Sobre mí', 'About me'], services: ['Servicios', 'Services'],
  skills: ['Habilidades', 'Skills'], stack: ['Stack', 'Stack'], ai: ['Inteligencia artificial', 'Artificial intelligence'],
  experience: ['Experiencia', 'Experience'],
  projects: ['Proyectos', 'Projects'], education: ['Educación', 'Education'],
  certifications: ['Certificaciones', 'Certifications'], blog: ['Blog', 'Blog'],
  reviews: ['Reseñas', 'Reviews'], contact: ['Contacto', 'Contact'],
}

export function sectionName(id: SectionId, locale: Locale) {
  return names[id][locale === 'es' ? 0 : 1]
}

export function selectedIndex(items: readonly { selected?: boolean }[], fallback: number) {
  const index = items.findIndex(item => item.selected)
  return index >= 0 ? index : Math.min(fallback, items.length - 1)
}

/** Remove hidden values before serializing props into public HTML. Never mutate the CMS copy. */
export function publicSections(source: SiteSections): SiteSections {
  const sections = structuredClone(source)
  for (const id of Object.keys(sections) as SectionId[]) {
    for (const locale of ['es', 'en'] as const) {
      const copy = sections[id][locale]
      copy.eyebrow ||= sectionName(id, locale)
      if ('index' in copy && copy.index) copy.index.eyebrow ||= copy.eyebrow
      if ('more' in copy) copy.more.eyebrow ||= copy.eyebrow
      for (const key of copy.hidden ?? []) {
        if (key === 'cv' && 'cvFile' in copy) delete copy.cvFile
        else if (key === 'more.lead' && 'more' in copy) copy.more.lead = []
        else if (key === 'index.lead' && 'index' in copy && copy.index) copy.index.lead = []
        else if (Object.hasOwn(copy, key)) {
          const record = copy as Record<string, unknown>
          record[key] = Array.isArray(record[key]) ? [] : ''
        }
      }
    }
  }
  return sections
}
