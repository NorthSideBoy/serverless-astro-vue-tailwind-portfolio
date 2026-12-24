import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { fixtureDocuments, FIXTURE_IDS } from '../src/lib/server/fixtures'
import type { CollectionName } from '../src/data/schemas/registry'
import type { Locale } from '../src/data/content'
import type { Theme } from '../src/stores/theme'
import {
  buildPreviewModel,
  normalizePreviewRecords,
  type PreviewBaseRecords,
} from '../src/components/admin/vue/preview/previewModel'

vi.stubEnv('PUBLIC_FIREBASE_API_KEY', 'fixture')
vi.stubEnv('PUBLIC_FIREBASE_AUTH_DOMAIN', 'fixture.firebaseapp.com')
vi.stubEnv('PUBLIC_FIREBASE_PROJECT_ID', 'fixture')
vi.stubEnv('PUBLIC_FIREBASE_APP_ID', '1:1:web:fixture')
const { default: PreviewSurface } = await import('../src/components/admin/vue/preview/PreviewSurface.vue')

const COLLECTIONS = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience',
  'projects', 'education', 'certifications', 'articles', 'reviews',
] as const

function baseRecords(): PreviewBaseRecords {
  return normalizePreviewRecords(Object.fromEntries(COLLECTIONS.map((name) => [
    name,
    (fixtureDocuments[name] as Record<string, unknown>[]).map((data) => ({
      id: String(data.id),
      data: JSON.parse(JSON.stringify(data)),
    })),
  ])) as never)
}

interface PreviewOptions {
  collection: CollectionName
  id: string
  draft?: Record<string, unknown>
  surface?: string
  locale?: Locale
  theme?: Theme
  base?: PreviewBaseRecords
}

async function renderPreview(options: PreviewOptions): Promise<string> {
  const base = options.base ?? baseRecords()
  const source = (base[options.collection] as Record<string, any>[])
    .find((row) => String(row.id) === options.id)
  const draft = options.draft ?? source ?? { id: options.id }
  const model = buildPreviewModel(base, {
    collection: options.collection,
    id: options.id,
    data: draft,
  })
  const app = createSSRApp({
    render: () => h(PreviewSurface, {
      model,
      collection: options.collection,
      collectionId: options.id,
      data: draft,
      locale: options.locale ?? 'es',
      theme: options.theme ?? 'dark',
      surface: options.surface ?? 'document',
    }),
  })
  return renderToString(app)
}

describe('document preview surfaces', () => {
  it('uses edited AI copy and the selected locale in the preview', async () => {
    const base = baseRecords()
    const id = FIXTURE_IDS.sections.ai
    const draft = structuredClone(base.siteSections.find(row => row.id === id)!) as Record<string, any>
    draft.copy.en.method[0].title = 'Preview method'
    const html = await renderPreview({ collection: 'siteSections', id, draft, base, surface: 'home', locale: 'en' })
    expect(html).toContain('Preview method')
    expect(html).toContain('Semantic search and RAG')
    expect(html).not.toContain('Búsqueda semántica')
  })

  it('refreshes AI method links from the edited technology references', async () => {
    const base = baseRecords()
    const id = FIXTURE_IDS.sections.ai
    const draft = structuredClone(base.siteSections.find(row => row.id === id)!) as Record<string, any>
    draft.copy.es.method[0].tech = []
    const withoutLinks = await renderPreview({ collection: 'siteSections', id, draft, base, surface: 'home', locale: 'es' })
    expect(withoutLinks).not.toContain('Acceptance criteria')
    draft.copy.es.method[0].tech = [{ id: '30dde830-ae72-4763-a354-c07e8944b01c' }]
    const withSdd = await renderPreview({ collection: 'siteSections', id, draft, base, surface: 'home', locale: 'es' })
    expect(withSdd).toContain('SDD')
    expect(withSdd).toContain('https://en.wikipedia.org/wiki/Spec-driven_development')
  })

  it('renders draft AI capabilities without losing an empty integration lead', async () => {
    const base = baseRecords()
    const id = FIXTURE_IDS.sections.ai
    const draft = structuredClone(base.siteSections.find(row => row.id === id)!) as Record<string, any>
    draft.copy.es.integrationsLead = []
    draft.copy.es.integrations[0].description = []
    const html = await renderPreview({ collection: 'siteSections', id, draft, base, surface: 'home', locale: 'es' })
    expect(html).toContain('Desarrollo guiado por especificaciones')
    expect(html).toContain('Búsqueda semántica y RAG')
  })

  it('renders only the selected article document', async () => {
    const base = baseRecords()
    const article = (base.articles as Record<string, any>[]).find((row) => row.id === FIXTURE_IDS.article)!
    const draft = structuredClone(article)
    draft.translations.es.title = 'Título del documento aislado'
    const html = await renderPreview({
      collection: 'articles', id: article.id, draft, base, surface: 'article',
    })
    expect(html).toContain('Título del documento aislado')
    expect(html).toContain('article-body')
    expect(html).toContain('Trabajemos juntos')
    expect(html).not.toContain('class="site-header')
    expect(html).not.toContain('<section id="about"')
    expect(html).not.toContain('id="main"')
  })

  it('renders only the selected project card without the projects index or home sections', async () => {
    const base = baseRecords()
    const project = (base.projects as Record<string, any>[]).find((row) => row.id === FIXTURE_IDS.projectMvc)!
    const indexHtml = await renderPreview({
      collection: 'projects', id: project.id, base, surface: 'projects',
    })
    expect(indexHtml).toContain('Fixture Project')
    expect(indexHtml).toContain('data-project-resources')
    expect(indexHtml).not.toContain('Second Fixture')
    expect(indexHtml).not.toContain('projects-grid')
    expect(indexHtml).not.toContain('<section id="projects"')
    expect(indexHtml).not.toContain('class="site-header')

    const homeHtml = await renderPreview({
      collection: 'projects', id: project.id, base, surface: 'home',
    })
    expect(homeHtml).toContain('featured-project')
    expect(homeHtml).not.toContain('Second Fixture')
    expect(homeHtml).not.toContain('<section id="projects"')
    expect(homeHtml).not.toContain('class="site-header')
  })

  it('renders only the selected review card', async () => {
    const base = baseRecords()
    const review = (base.reviews as Record<string, any>[]).find((row) => row.id === FIXTURE_IDS.reviewFixture)!
    const html = await renderPreview({
      collection: 'reviews', id: review.id, base, surface: 'document',
      draft: { ...review, quote: 'Reseña aislada con su propia tarjeta pública.' },
    })
    expect(html).toContain('Reseña aislada con su propia tarjeta pública.')
    expect(html).toContain('review-card-item')
    expect(html).not.toContain('<section id="testimonials"')
    expect(html).not.toContain('Pending')
    expect(html).not.toContain('class="site-header')
  })

  it('renders only the selected experience, education and certification items', async () => {
    const base = baseRecords()
    const experience = (base.experience as Record<string, any>[])[0]!
    const experienceHtml = await renderPreview({
      collection: 'experience', id: experience.id, base,
      draft: { ...experience, org: 'Solo esta experiencia' },
      locale: 'en',
    })
    expect(experienceHtml).toContain('Solo esta experiencia')
    expect(experienceHtml).toContain('PRESENT')
    expect(experienceHtml).not.toContain('<section id="experience"')
    expect(experienceHtml).not.toContain('Descargar CV')
    expect(experienceHtml).not.toContain('class="site-header')

    const education = (base.education as Record<string, any>[])[0]!
    const educationHtml = await renderPreview({
      collection: 'education', id: education.id, base,
      draft: { ...education, institutionHref: 'https://example.com/centro' },
    })
    expect(educationHtml).toContain('Fixture University')
    expect(educationHtml).toContain('https://example.com/centro')
    expect(educationHtml).not.toContain('<section id="education"')
    expect(educationHtml).not.toContain('<section id="about"')

    const certification = (base.certifications as Record<string, any>[])[0]!
    const certificationHtml = await renderPreview({
      collection: 'certifications', id: certification.id, base,
      draft: { ...certification, credentialId: 'CREDENCIAL-AISLADA' },
      locale: 'en',
    })
    expect(certificationHtml).toContain('CREDENCIAL-AISLADA')
    expect(certificationHtml).toContain('Fixture Certification')
    expect(certificationHtml).not.toContain(`>${certification.id}<`)
    expect(certificationHtml).not.toContain('<section id="certifications"')
  })

  it('renders only the selected stack tile or stack group', async () => {
    const base = baseRecords()
    const technology = (base.technologies as Record<string, any>[]).find((row) => row.id === FIXTURE_IDS.techTypescript)!
    const tileHtml = await renderPreview({
      collection: 'technologies', id: technology.id, base,
    })
    expect(tileHtml).toContain('TypeScript')
    expect(tileHtml).toContain('stack-tile')
    expect(tileHtml).not.toContain('Astro')
    expect(tileHtml).not.toContain('<section id="stack"')

    const conceptHtml = await renderPreview({
      collection: 'technologies', id: technology.id, base,
      draft: { ...technology, type: 'concept', stackGroupId: undefined, hoverColor: undefined, icon: undefined },
    })
    expect(conceptHtml).toContain('no se muestra en el stack público')
    expect(conceptHtml).not.toContain('stack-tile')

    const group = (base.stackGroups as Record<string, any>[])[0]!
    const groupHtml = await renderPreview({
      collection: 'stackGroups', id: group.id, base,
      draft: { ...group, name: { es: 'Grupo Aislado', en: 'Isolated group' } },
    })
    expect(groupHtml).toContain('Grupo Aislado')
    expect(groupHtml).toContain('TypeScript')
    expect(groupHtml).not.toContain('<section id="stack"')
    expect(groupHtml).not.toContain('Fixture statement')
  })

  it('renders only the selected chapter or its index intro', async () => {
    const base = baseRecords()
    const about = (base.siteSections as Record<string, any>[]).find((row) => row.sectionId === 'about')!
    const aboutHtml = await renderPreview({
      collection: 'siteSections', id: about.id, base, surface: 'home',
      draft: {
        ...about,
        copy: { ...about.copy, es: { ...about.copy.es, eyebrow: 'CAPÍTULO AISLADO' } },
      },
    })
    expect(aboutHtml).toContain('CAPÍTULO AISLADO')
    expect(aboutHtml).toContain('<section id="about"')
    expect(aboutHtml).not.toContain('<section id="services"')
    expect(aboutHtml).not.toContain('id="hero-title"')
    expect(aboutHtml).not.toContain('class="site-header')

    const projectsSection = (base.siteSections as Record<string, any>[]).find((row) => row.sectionId === 'projects')!
    const indexIntroHtml = await renderPreview({
      collection: 'siteSections', id: projectsSection.id, base, surface: 'projects',
      draft: {
        ...projectsSection,
        copy: {
          ...projectsSection.copy,
          es: {
            ...projectsSection.copy.es,
            index: { ...projectsSection.copy.es.index, title: 'Índice aislado' },
          },
        },
      },
    })
    expect(indexIntroHtml).toContain('Índice aislado')
    expect(indexIntroHtml).not.toContain('data-project-card')
    expect(indexIntroHtml).not.toContain('id="projects-grid"')
    expect(indexIntroHtml).not.toContain('<section id="about"')

    const blogSection = (base.siteSections as Record<string, any>[]).find((row) => row.sectionId === 'blog')!
    const blogIntroHtml = await renderPreview({
      collection: 'siteSections', id: blogSection.id, base, surface: 'blog',
    })
    expect(blogIntroHtml).toContain('Fixture blog')
    expect(blogIntroHtml).not.toContain('Solo disponible en español')
    expect(blogIntroHtml).not.toContain('<section id="about"')
  })

  it('renders only the affected settings component per surface', async () => {
    const base = baseRecords()
    const settings = (base.siteSettings as Record<string, any>[])[0]!
    const draft = {
      ...settings,
      identity: { ...settings.identity, alternateName: 'NSB AJUSTES' },
      author: { ...settings.author, name: 'Firma Ajustes', note: { es: 'Nota de autor ajustada.', en: 'Adjusted author note.' } },
      footer: { ...settings.footer, meta: '2026 · AJUSTES' },
    }
    const headerHtml = await renderPreview({
      collection: 'siteSettings', id: settings.id, base, draft, surface: 'header',
    })
    expect(headerHtml).toContain('NSB AJUSTES')
    expect(headerHtml).not.toContain('<section id="about"')
    expect(headerHtml).not.toContain(' id="main"')

    const footerHtml = await renderPreview({
      collection: 'siteSettings', id: settings.id, base, draft, surface: 'footer',
    })
    expect(footerHtml).toContain('2026 · AJUSTES')
    expect(footerHtml).not.toContain('class="site-header')

    const authorHtml = await renderPreview({
      collection: 'siteSettings', id: settings.id, base, draft, surface: 'author',
    })
    expect(authorHtml).toContain('Firma Ajustes')
    expect(authorHtml).toContain('Nota de autor ajustada.')
    expect(authorHtml).not.toContain('article-body')
    expect(authorHtml).not.toContain('class="site-header')

    const seoHtml = await renderPreview({
      collection: 'siteSettings', id: settings.id, base, draft, surface: 'seo',
    })
    expect(seoHtml).toContain('Vista en buscadores y redes')
    expect(seoHtml).not.toContain('class="site-header')
    expect(seoHtml).not.toContain('<section id="about"')
  })
})
