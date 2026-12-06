import type { ContentGraph } from '@/data/schemas/graph'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import { validateContentGraph } from '@/data/schemas/graph'
import { parseCollection } from '@/data/schemas/registry'
import { sortReviewDocuments } from '@/data/reviews'
import {
  toArticle, toCertification, toEducation, toExperience, toProject, toPublicTestimonial, toSiteSettings, toSiteSections,
} from '@/data/mappers'

/**
 * Test-only content. It exercises every renderer without reading Firestore.
 * Production builds keep using loadContent(); set CONTENT_SOURCE=fixture only
 * for local visual and browser tests.
 */
const localized = (value: string) => ({ es: value, en: value })
const inline = (text: string): SectionInlineNode[] => [{ type: 'text', text }]
const header = (id: string) => ({
  es: { eyebrow: id.toUpperCase(), title: id, lead: inline(`Contenido de prueba: ${id}`) },
  en: { eyebrow: id.toUpperCase(), title: id, lead: inline(`Fixture content: ${id}`) },
})
const section = (id: string, copy: { es: Record<string, unknown>; en: Record<string, unknown> }) => ({
  id,
  copy,
})

const indexCopy = (title: string, lead: string) => ({
  eyebrow: title.toUpperCase(),
  title,
  lead: inline(lead),
  meta: { title, description: lead },
})

export const fixtureDocuments = {
  siteSettings: [{
    id: 'main',
    identity: {
      personName: 'Said Lucena',
      alternateName: 'NorthSideBoy',
      role: 'BACKEND-LEANING FULL STACK DEVELOPER',
      jobTitle: 'Desarrollador Full Stack con foco en backend',
      availability: localized('Disponible para proyectos y oportunidades laborales.'),
    },
    contact: {
      email: 'saidlucena519@gmail.com',
      phone: '+58 424 888 7764',
      whatsapp: '584248887764',
      socials: [{ label: 'GitHub', href: 'https://github.com/NorthSideBoy' }],
    },
    location: {
      label: localized('Caracas, Venezuela'),
      short: 'Caracas, VE',
      locality: 'Caracas',
      country: 'VE',
      timezone: 'UTC−4 · VET',
    },
    author: {
      name: 'Said Lucena',
      initials: 'SL',
      note: localized('Desarrollador full stack con foco en backend.'),
    },
    footer: {
      tagline: localized('«Es el final del camino. Vámonos.»'),
      meta: '2026 · 0417',
      copyright: localized('© 2026 Said Lucena · Caracas, VE'),
    },
    seo: {
      title: localized('NorthSideBoy (Said Lucena) — Desarrollador Full Stack'),
      description: localized('Portfolio de NorthSideBoy, Said Lucena: desarrollo backend y full stack.'),
      ogImageAlt: localized('NorthSideBoy — portfolio de Said Lucena'),
    },
  }],
  siteSections: [
    section('hero', {
      es: { eyebrow: 'DOSSIER', statement: inline('Fixture statement'), primary: 'Ver proyectos', secondary: 'Escríbeme', stats: [{ value: '04', label: 'años' }, { value: '03', label: 'sistemas' }] },
      en: { eyebrow: 'DOSSIER', statement: inline('Fixture statement'), primary: 'See projects', secondary: 'Get in touch', stats: [{ value: '04', label: 'years' }, { value: '03', label: 'systems' }] },
    }),
    section('about', {
      es: { eyebrow: 'HOLA', title: 'Hola', titleAccent: 'soy Said', recordLabel: 'FICHA', body: [
        { type: 'paragraph', segments: [{ type: 'text', text: 'Párrafo de prueba de Sobre mí con ' }, { type: 'text', text: 'negrita', marks: ['strong'] }, { type: 'text', text: ' y ' }, { type: 'link', href: 'https://example.com/about', children: [{ type: 'text', text: 'enlace' }] }, { type: 'text', text: '.' }] },
        { type: 'list', items: [{ segments: [{ type: 'text', text: 'Elemento de lista de prueba' }] }] },
      ], facts: [{ label: 'Ubicación', value: 'Caracas' }], rolesLabel: 'ROLES', roles: [{ title: 'Backend', description: inline('APIs y datos.') }] },
      en: { eyebrow: 'HI', title: 'Hi', titleAccent: "I'm Said", recordLabel: 'RECORD', body: [
        { type: 'paragraph', segments: [{ type: 'text', text: 'Fixture About paragraph with ' }, { type: 'text', text: 'bold', marks: ['strong'] }, { type: 'text', text: ' and ' }, { type: 'link', href: 'https://example.com/about', children: [{ type: 'text', text: 'link' }] }, { type: 'text', text: '.' }] },
        { type: 'list', items: [{ segments: [{ type: 'text', text: 'Fixture list item' }] }] },
      ], facts: [{ label: 'Location', value: 'Caracas' }], rolesLabel: 'ROLES', roles: [{ title: 'Backend', description: inline('APIs and data.') }] },
    }),
    section('services', {
      es: { ...header('services').es, primaryLabel: 'SERVICIOS PRINCIPALES', complementaryLabel: 'OTROS SERVICIOS', ctaAction: 'Cuéntame qué necesitas', primary: [{ title: 'Sistemas', description: inline('Descripción del servicio principal.'), scope: ['Gestión'] }, { title: 'Sitios web', description: inline('Segundo servicio principal de prueba.'), scope: ['Catálogo'] }], complementary: [{ title: 'Soporte', description: inline('Descripción del servicio complementario.'), scope: [] }] },
      en: { ...header('services').en, primaryLabel: 'MAIN SERVICES', complementaryLabel: 'OTHER SERVICES', ctaAction: 'Tell me what you need', primary: [{ title: 'Systems', description: inline('Main service description.'), scope: ['Management'] }, { title: 'Websites', description: inline('Second fixture main service.'), scope: ['Catalogue'] }], complementary: [{ title: 'Support', description: inline('Complementary service description.'), scope: [] }] },
    }),
    section('skills', {
      es: { ...header('skills').es, areasLabel: 'ÁREAS', areasAction: 'ÁREA SELECCIONADA', practicesLabel: 'PRÁCTICAS', closeAction: 'Ver proyectos', areas: [
        { label: 'INTERFAZ', detail: 'pantallas · flujos', decision: 'Cómo se usa el sistema', what: inline('Descripción del área.') },
        { label: 'API', detail: 'endpoints · permisos', decision: 'Cómo se comunican la interfaz y los servicios', what: inline('Descripción del área.') },
        { label: 'DOMINIO', detail: 'reglas · procesos', decision: 'Dónde vive la lógica de negocio', what: inline('Descripción del área.') },
        { label: 'DATOS', detail: 'esquemas · consultas', decision: 'Cómo se guarda y se consulta la información', what: inline('Descripción del área.') },
        { label: 'ARQUITECTURA', detail: 'límites · dependencias', decision: 'Cómo se organiza el conjunto', what: inline('Descripción del área.') },
      ], practices: Array.from({ length: 3 }, (_, index) => ({ label: `PRÁCTICA ${index + 1}`, what: inline('Descripción de la práctica.') })) },
      en: { ...header('skills').en, areasLabel: 'AREAS', areasAction: 'SELECTED AREA', practicesLabel: 'PRACTICES', closeAction: 'View projects', areas: [
        { label: 'INTERFACE', detail: 'screens · flows', decision: 'How the system is used', what: inline('Area description.') },
        { label: 'API', detail: 'endpoints · permissions', decision: 'How the interface and the services communicate', what: inline('Area description.') },
        { label: 'DOMAIN', detail: 'rules · processes', decision: 'Where business logic lives', what: inline('Area description.') },
        { label: 'DATA', detail: 'schemas · queries', decision: 'How information is stored and queried', what: inline('Area description.') },
        { label: 'ARCHITECTURE', detail: 'boundaries · dependencies', decision: 'How the whole is organised', what: inline('Area description.') },
      ], practices: Array.from({ length: 3 }, (_, index) => ({ label: `PRACTICE ${index + 1}`, what: inline('Practice description.') })) },
    }),
    section('stack', {
      es: { ...header('stack').es, technologiesLabel: 'tecnologías', areasLabel: 'áreas', coreLabel: 'NÚCLEO' },
      en: { ...header('stack').en, technologiesLabel: 'technologies', areasLabel: 'areas', coreLabel: 'CORE' },
    }),
    section('experience', {
      es: { ...header('experience').es, cv: 'Descargar CV', reviewLabel: 'RESEÑA VINCULADA', reviewsLabel: 'RESEÑAS VINCULADAS', projectLabel: 'PROYECTO VINCULADO', projectsLabel: 'PROYECTOS VINCULADOS' },
      en: { ...header('experience').en, cv: 'Download CV', reviewLabel: 'LINKED REVIEW', reviewsLabel: 'LINKED REVIEWS', projectLabel: 'LINKED PROJECT', projectsLabel: 'LINKED PROJECTS' },
    }),
    section('projects', {
      es: { ...header('projects').es, more: { eyebrow: 'OTROS', title: 'Más proyectos', lead: inline('Fixture more') }, index: indexCopy('Proyectos', 'Fixture projects') },
      en: { ...header('projects').en, more: { eyebrow: 'MORE', title: 'More projects', lead: inline('Fixture more') }, index: indexCopy('Projects', 'Fixture projects') },
    }),
    section('education', header('education')),
    section('certifications', header('certifications')),
    section('blog', {
      es: { ...header('blog').es, index: indexCopy('Blog', 'Fixture blog') },
      en: { ...header('blog').en, index: indexCopy('Blog', 'Fixture blog') },
    }),
    section('reviews', header('reviews')),
    section('contact', {
      es: { ...header('contact').es, question: '¿Tienes un sistema?', paragraph: inline('Cuéntame el problema.'), badges: ['PROYECTOS', 'REMOTO'] },
      en: { ...header('contact').en, question: 'Do you have a system?', paragraph: inline('Tell me the problem.'), badges: ['PROJECTS', 'REMOTE'] },
    }),
  ],
  stackGroups: [{ id: 'backend', order: 0, name: localized('Backend'), description: localized('Grupo de prueba') }],
  technologies: [
    { id: 'typescript', name: 'TypeScript', tag: localized('Lenguaje'), href: 'https://www.typescriptlang.org/', icon: 'typescript', hoverColor: { dark: '#3178c6', light: '#3178c6' }, core: true, stackGroupId: 'backend', order: 0, type: 'technology' },
    { id: 'astro', name: 'Astro', tag: localized('Framework'), href: 'https://astro.build/', icon: 'astro', hoverColor: { dark: '#ff5d01', light: '#ff5d01' }, core: true, stackGroupId: 'backend', order: 1, type: 'technology' },
    { id: 'fixture-custom', name: 'Fixture Custom', tag: localized('Custom'), href: 'https://example.com/custom', customIcon: '/images/tech-icons/fixture.svg', hoverColor: { dark: '#65C978', light: '#21783C' }, core: false, stackGroupId: 'backend', order: 2, type: 'technology' },
  ],
  experience: [{
    id: 'fixture-role', order: 0, org: 'Fixture Org', role: 'Developer',
    location: localized('Remoto'), summary: localized('Resumen de prueba'),
    bullets: { es: ['Logro de prueba'], en: ['Fixture achievement'] },
    tech: [{ id: 'typescript' }], startMonth: '2024-01', endMonth: null,
  }],
  projects: [{
    id: 'mvc-boilerplate', order: 0, title: localized('Fixture Project'), summary: localized('Resumen del proyecto'),
    description: localized('Descripción del proyecto de prueba'), collaboration: false, featured: true,
    visibility: 'public', context: localized('Producto'), experienceIds: ['fixture-role'],
    role: localized('Developer'), period: localized('2024'), tech: [{ id: 'typescript' }, { id: 'astro' }],
    media: { type: 'monogram', label: 'FP' },
    links: [{ kind: 'code', href: 'https://github.com/NorthSideBoy/mvc-boilerplate', label: localized('Código'), primary: true }],
    code: 'const fixture = true', repos: ['NorthSideBoy/mvc-boilerplate'],
  }, {
    id: 'second-project', order: 1, title: localized('Second Fixture'), summary: localized('Segundo proyecto'),
    collaboration: true, featured: false, visibility: 'private', context: localized('Cliente'),
    experienceIds: [], tech: [{ id: 'typescript' }], media: { type: 'monogram', label: 'SF' }, links: [],
  }],
  education: [{
    id: 'fixture-education', order: 0, title: localized('Ingeniería'), institution: 'Fixture University',
    location: localized('Caracas'), description: localized('Formación de prueba'), startYear: 2018, endYear: 2023,
  }],
  certifications: [{
    id: 'fixture-cert', order: 0, title: 'Fixture Certification', provider: 'Fixture Provider',
    issuedMonth: '2024-01', href: 'https://example.com/certificate',
  }],
  articles: [{
    id: 'fixture-article', order: 0, status: 'published', publishedAt: '2024-01-01', updatedAt: '2024-01-02',
    cover: { src: '/images/fixture/cover.png', alt: localized('Portada de prueba'), width: 1200, height: 750 },
    featured: true,
    translations: {
      es: {
        title: 'Artículo de prueba', excerpt: 'Resumen del artículo de prueba', category: 'Pruebas',
        blocks: [
          { id: 'intro', type: 'heading', level: 2, segments: [{ type: 'text', text: 'Introducción' }] },
          { type: 'paragraph', segments: [{ type: 'text', text: 'Texto con ' }, { type: 'text', text: 'énfasis', marks: ['strong'] }, { type: 'text', text: ' y un ' }, { type: 'link', href: 'https://example.com', children: [{ type: 'text', text: 'enlace' }] }, { type: 'text', text: '.' }] },
          { type: 'callout', tone: 'note', title: 'Nota', segments: [{ type: 'text', text: 'Contenido de la nota.' }, { type: 'footnoteRef', id: 'note-1' }] },
          { type: 'quote', segments: [{ type: 'text', text: 'Una cita de prueba.' }], cite: { text: 'Fuente de prueba', href: 'https://example.com/source' } },
          { type: 'list', ordered: true, items: [{ segments: [{ type: 'text', text: 'Primer punto' }], children: [{ segments: [{ type: 'text', text: 'Punto anidado' }] }] }, { segments: [{ type: 'text', text: 'Segundo punto' }] }] },
          { type: 'code', lang: 'ts', label: 'Ejemplo', code: 'const fixture = true' },
          { type: 'image', src: '/images/fixture/body.png', alt: 'Imagen de prueba', caption: 'Pie de prueba' },
          { type: 'gallery', columns: 2, items: [{ src: '/images/fixture/gallery-a.png', alt: 'Galería A' }, { src: '/images/fixture/gallery-b.png', alt: 'Galería B' }] },
          { type: 'divider' },
          { type: 'table', caption: 'Tabla de prueba', head: { cells: [{ segments: [{ type: 'text', text: 'A' }] }, { segments: [{ type: 'text', text: 'B' }] }] }, rows: [{ cells: [{ segments: [{ type: 'text', text: '1' }] }, { segments: [{ type: 'text', text: '2' }] }] }] },
          { type: 'embed', provider: 'youtube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Vídeo de prueba' },
          { type: 'file', src: '/files/fixture/doc.pdf', label: 'Documento de prueba', meta: 'PDF · 10 KB', download: true },
          { type: 'footnotes', items: [{ id: 'note-1', segments: [{ type: 'text', text: 'Nota al pie de prueba.' }] }] },
        ],
      },
      en: {
        title: 'Fixture article', excerpt: 'Fixture article excerpt', category: 'Testing',
        blocks: [
          { id: 'intro', type: 'heading', level: 2, segments: [{ type: 'text', text: 'Introduction' }] },
          { type: 'paragraph', segments: [{ type: 'text', text: 'Fixture paragraph.' }] },
        ],
      },
    },
  }, {
    id: 'solo-es', order: 1, status: 'published', publishedAt: '2024-02-01', updatedAt: '2024-02-02',
    cover: { src: '/images/fixture/cover.png', alt: localized('Portada de prueba'), width: 1200, height: 750 },
    featured: false,
    translations: {
      es: {
        title: 'Artículo solo en español', excerpt: 'Solo disponible en español', category: 'Pruebas',
        blocks: [
          { id: 'intro', type: 'heading', level: 2, segments: [{ type: 'text', text: 'Introducción' }] },
          { type: 'paragraph', segments: [{ type: 'text', text: 'Contenido solo en español.' }] },
        ],
      },
    },
  }, {
    id: 'solo-en', order: 2, status: 'published', publishedAt: '2024-03-01', updatedAt: '2024-03-02',
    cover: { src: '/images/fixture/cover.png', alt: localized('Fixture cover'), width: 1200, height: 750 },
    featured: false,
    translations: {
      en: {
        title: 'English only article', excerpt: 'Only available in English', category: 'Testing',
        blocks: [
          { id: 'intro', type: 'heading', level: 2, segments: [{ type: 'text', text: 'Introduction' }] },
          { type: 'paragraph', segments: [{ type: 'text', text: 'English-only content.' }] },
        ],
      },
    },
  }],
  reviews: [{
    id: 'fixture-review', anchorId: 'andrea-rivas', source: 'editorial', authorUid: null, approved: true, order: 0,
    locale: 'es', createdAt: '2024-01-01T00:00:00.000Z', updatedAt: '2024-01-02T00:00:00.000Z',
    author: { provider: 'Google', name: 'Andrea Rivas', email: 'andrea.rivas@example.com', photo: '/images/fixture/avatar.png', roles: ['Directora de operaciones', 'Cliente'] },
    quote: 'El sistema nos permitió unificar el seguimiento de cada proceso y cerrar el mes con información confiable.', experienceIds: ['fixture-role'], projectSlugs: ['mvc-boilerplate'],
  }, {
    id: 'pending-review', anchorId: 'pending-review', source: 'visitor', authorUid: 'pending-review', approved: false,
    locale: 'en', createdAt: '2024-02-01T00:00:00.000Z', updatedAt: '2024-02-01T00:00:00.000Z',
    author: { provider: 'Google', name: 'Pending Reviewer', email: 'pending@example.com', photoUrl: 'https://lh3.googleusercontent.com/pending', roles: ['Client'] },
    quote: 'This pending review must never reach the public build or the home page.', experienceIds: [], projectSlugs: [],
  }],
}

export function loadFixtureContent() {
  const reviews = parseCollection('reviews', fixtureDocuments.reviews).filter(
    (review) => review.approved,
  )
  const siteSettings = parseCollection('siteSettings', fixtureDocuments.siteSettings)
  const siteSections = parseCollection('siteSections', fixtureDocuments.siteSections)
  const graph: ContentGraph = {
    siteSettings,
    siteSections,
    stackGroups: parseCollection('stackGroups', fixtureDocuments.stackGroups),
    technologies: parseCollection('technologies', fixtureDocuments.technologies),
    experience: parseCollection('experience', fixtureDocuments.experience),
    projects: parseCollection('projects', fixtureDocuments.projects),
    education: parseCollection('education', fixtureDocuments.education),
    certifications: parseCollection('certifications', fixtureDocuments.certifications),
    articles: parseCollection('articles', fixtureDocuments.articles),
    reviews,
  }
  const issues = validateContentGraph(graph)
  if (issues.length) throw new Error(`Fixture content is invalid:\n${issues.join('\n')}`)
  const sort = <T extends { order: number }>(items: T[]) => [...items].sort((a, b) => a.order - b.order)
  const settings = toSiteSettings(graph.siteSettings)
  return {
    settings,
    sections: toSiteSections(graph.siteSections),
    groups: sort(graph.stackGroups),
    technologies: sort(graph.technologies),
    experience: sort(graph.experience).map((item) => toExperience(item, graph.technologies)),
    projects: sort(graph.projects).map((item) => toProject(item, graph.technologies)),
    education: sort(graph.education).map(toEducation),
    certifications: sort(graph.certifications).map(toCertification),
    articles: sort(graph.articles).filter((item) => item.status === 'published').map((item) => toArticle(item, settings.author)),
    reviews: sortReviewDocuments(graph.reviews).map(toPublicTestimonial),
  }
}
