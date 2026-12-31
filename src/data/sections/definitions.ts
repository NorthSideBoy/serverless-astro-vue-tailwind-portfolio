import { aboutTitleLimit, sectionIds, type SectionId } from '@/data/schemas/siteSection'
import { sectionSeals } from '@/data/sections/presentation'

export type SectionSurface = 'home' | 'projects-index' | 'blog-index' | 'reviews-index' | 'articles'

export type SectionFieldType =
  | 'localized-text'
  | 'localized-textarea'
  | 'localized-list'
  | 'localized-object-list'
  | 'localized-rich-text'
  | 'localized-rich-blocks'
  | 'pdf'

export type SectionItemFieldType = 'text' | 'string-list' | 'rich-text' | 'tech'

export type SectionItemField = {
  optional?: boolean
  key: string
  label: string
  type: SectionItemFieldType
  hint?: string
  max?: number
  minItems?: number
  maxItems?: number
}

export type SectionField = {
  optional?: boolean
  hideable?: boolean
  key: string
  label: string
  type: SectionFieldType
  hint?: string
  max?: number
  minItems?: number
  maxItems?: number
  itemLabel?: string
  itemFields?: SectionItemField[]
}

export type SectionGroup = {
  surface?: 'index' | 'seo'
  title: string
  hint?: string
  path?: string
  fields: SectionField[]
}

export type SectionDefinition = {
  id: SectionId
  label: string
  seal: string
  anchor: string
  order: number
  surfaces: SectionSurface[]
  hint: string
  groups: SectionGroup[]
}

const custom = (key: string, label: string, max = 80, hint?: string): SectionField =>
  ({ key, label, type: max > 160 ? 'localized-textarea' : 'localized-text', max, optional: true, hint })
const eyebrow = custom('eyebrow', 'Antetítulo', 80, 'Si lo dejas vacío se usa el nombre de la sección.')
const lead: SectionField = { key: 'lead', label: 'Introducción', type: 'localized-rich-text', optional: true, hideable: true, max: 1200 }
const actions: SectionGroup = { title: 'Enlaces', fields: [
  custom('projectsAction', 'Texto del enlace a Proyectos'),
  custom('contactAction', 'Texto del enlace a Contacto'),
] }
const closing: SectionGroup = { title: 'Cierre', fields: [
  { key: 'closing', label: 'Texto de cierre', type: 'localized-rich-text', max: 600, optional: true, hideable: true },
] }
const headerFields: SectionField[] = [
  eyebrow,
  { key: 'title', label: 'Título', type: 'localized-text', max: 120 },
  lead,
]

function headerGroup(hint?: string): SectionGroup {
  return { title: 'Encabezado', hint, fields: headerFields }
}

const moreGroup: SectionGroup = {
  title: 'Bloque «ver más»',
  hint: 'Solo en Inicio.',
  path: 'more',
  fields: [
    eyebrow,
    { key: 'title', label: 'Título', type: 'localized-text', max: 120 },
    lead,
  ],
}

function indexGroups(surface: 'proyectos' | 'blog' | 'resenas'): SectionGroup[] {
  const indexHint = surface === 'blog'
    ? 'El título también identifica el blog en los datos estructurados de los artículos.'
    : surface === 'resenas'
      ? 'Encabezado de la lista completa de reseñas aprobadas.'
      : 'Encabezado del catálogo completo.'
  const seoHint = surface === 'blog'
    ? 'La descripción también se usa en los datos estructurados de los artículos.'
    : surface === 'resenas'
      ? 'Metadatos y datos estructurados de la página de reseñas.'
      : 'Metadatos de la página de proyectos.'
  return [{
    title: `Página de ${surface}`,
    surface: 'index',
    hint: indexHint,
    path: 'index',
    fields: headerFields,
  }, {
    title: 'Buscadores',
    surface: 'seo',
    hint: seoHint,
    path: 'index',
    fields: [
      { key: 'meta.title', label: 'Título para buscadores', type: 'localized-text', max: 80 },
      {
        key: 'meta.description',
        label: 'Descripción para buscadores',
        type: 'localized-textarea',
        max: 160,
      },
    ],
  }]
}

export const sectionDefinitions = {
  hero: {
    id: 'hero',
    label: 'Portada',
    seal: sectionSeals.hero,
    anchor: 'top',
    order: 0,
    surfaces: ['home'],
    hint: 'Presentación y cifras.',
    groups: [
      {
        title: 'Presentación',
        hint: 'Nombre, cargo y disponibilidad se editan en Ajustes.',
        fields: [
          eyebrow,
          { key: 'statement', label: 'Texto de presentación', type: 'localized-rich-text', max: 240 },
        ],
      },
      actions,
      {
        title: 'Cifras',
        hint: 'Puedes destacar una cifra con el color de acento.',
        fields: [
          {
            key: 'stats',
            label: 'Cifras de la portada',
            type: 'localized-object-list',
            optional: true, hideable: true, maxItems: 2,
            itemLabel: 'Cifra',
            itemFields: [
              { key: 'value', label: 'Valor', type: 'text', max: 20 },
              { key: 'label', label: 'Etiqueta', type: 'text', max: 80 },
            ],
          },
        ],
      },
    ],
  },
  about: {
    id: 'about',
    label: 'Sobre mí',
    seal: sectionSeals.about,
    anchor: 'about',
    order: 1,
    surfaces: ['home'],
    hint: 'Biografía, ficha y roles.',
    groups: [
      {
        title: 'Encabezado',
        fields: [
          eyebrow,
          { key: 'title', label: 'Título', type: 'localized-text', max: aboutTitleLimit },
        ],
      },
      {
        title: 'Contenido',
        fields: [
          {
            key: 'body',
            label: 'Biografía',
            type: 'localized-rich-blocks',
            maxItems: 12,
          },
        ],
      },
      actions,
      {
        title: 'Ficha',
        fields: [
          custom('factsTitle', 'Título de la ficha'),
          {
            key: 'facts',
            label: 'Datos de la ficha',
            type: 'localized-object-list',
            optional: true, hideable: true, minItems: 0,
            maxItems: 8,
            itemLabel: 'Dato',
            itemFields: [
              { key: 'label', label: 'Nombre del dato', type: 'text', max: 80 },
              { key: 'value', label: 'Contenido', type: 'text', max: 240 },
            ],
          },
        ],
      },
      {
        title: 'Roles',
        fields: [
          custom('rolesTitle', 'Título del grupo'),
          {
            key: 'roles',
            label: 'Roles',
            type: 'localized-object-list',
            optional: true, hideable: true, minItems: 0,
            maxItems: 8,
            itemLabel: 'Rol',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text', max: 240 },
            ],
          },
        ],
      },
    ],
  },
  services: {
    id: 'services',
    label: 'Servicios',
    seal: sectionSeals.services,
    anchor: 'services',
    order: 2,
    surfaces: ['home'],
    hint: 'Servicios principales y complementarios.',
    groups: [
      headerGroup(),
      {
        title: 'Servicios principales',
        hint: 'El primero se destaca. Máximo 6.',
        fields: [
          custom('primaryLabel', 'Título del grupo'),
          {
            key: 'primary',
            label: 'Servicios principales',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 6,
            itemLabel: 'Servicio principal',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text', max: 1200 },
              { key: 'scope', label: 'Alcance', type: 'string-list', max: 60, maxItems: 6 },
            ],
          },
        ],
      },
      {
        title: 'Servicios complementarios',
        hint: 'Máximo 8.',
        fields: [
          custom('complementaryLabel', 'Título del grupo'),
          {
            key: 'complementary',
            label: 'Servicios complementarios',
            type: 'localized-object-list',
            optional: true, hideable: true, minItems: 0,
            maxItems: 8,
            itemLabel: 'Servicio complementario',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text', max: 1200 },
              { key: 'scope', label: 'Alcance', type: 'string-list', max: 60, maxItems: 6 },
            ],
          },
        ],
      },
      { title: 'Contacto', fields: [custom('ctaAction', 'Texto del botón de contacto')] },
    ],
  },
  skills: {
    id: 'skills',
    label: 'Habilidades',
    seal: sectionSeals.skills,
    anchor: 'skills',
    order: 3,
    surfaces: ['home'],
    hint: 'Áreas de trabajo y prácticas.',
    groups: [
      headerGroup(),
      {
        title: 'Áreas',
        hint: 'Elige entre 2 y 5 áreas y selecciona la que se abrirá al entrar.',
        fields: [
          custom('areasTitle', 'Título del grupo'),
          {
            key: 'areas',
            label: 'Áreas de trabajo',
            type: 'localized-object-list',
            minItems: 2, maxItems: 5,
            itemLabel: 'Área',
            itemFields: [
              { key: 'label', label: 'Nombre del área', type: 'text', max: 80 },
              { key: 'detail', label: 'Texto secundario', type: 'text', max: 80, optional: true },
              { key: 'decision', label: 'Título del contenido', type: 'text', max: 160 },
              { key: 'what', label: 'Descripción', type: 'rich-text', max: 1200 },
            ],
          },
        ],
      },
      {
        title: 'Prácticas',
        fields: [
          custom('practicesTitle', 'Título del grupo'),
          {
            key: 'practices',
            label: 'Prácticas transversales',
            type: 'localized-object-list',
            optional: true, hideable: true, maxItems: 4,
            itemLabel: 'Práctica',
            itemFields: [
              { key: 'label', label: 'Nombre de la práctica', type: 'text', max: 80 },
              { key: 'what', label: 'Descripción', type: 'rich-text', max: 240 },
            ],
          },
        ],
      },
      { title: 'Enlace', fields: [custom('projectsAction', 'Texto del enlace a Proyectos')] },
    ],
  },
  stack: {
    id: 'stack',
    label: 'Stack',
    seal: sectionSeals.stack,
    anchor: 'stack',
    order: 4,
    surfaces: ['home'],
    hint: 'Encabezado del stack.',
    groups: [
      headerGroup(),
    ],
  },
  ai: {
    id: 'ai',
    label: 'Inteligencia artificial',
    seal: sectionSeals.ai,
    anchor: 'ai',
    order: 5,
    surfaces: ['home'],
    hint: 'Método de trabajo con IA e integraciones para productos.',
    groups: [
      headerGroup(),
      {
        title: 'Método de trabajo',
        hint: 'Hasta 8 bloques, máximo 6 recomendados.',
        fields: [
          { key: 'methodTitle', label: 'Título del grupo', type: 'localized-text', max: 120 },
          { key: 'method', label: 'Cómo trabajo con IA', type: 'localized-object-list',
            minItems: 1, maxItems: 8, itemLabel: 'Bloque', itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text', max: 600 },
              { key: 'tech', label: 'Tecnologías y conceptos', type: 'tech', hint: 'Se muestran debajo del bloque en este orden.' },
            ] },
        ],
      },
      {
        title: 'IA en productos',
        fields: [
          { key: 'integrationsTitle', label: 'Título', type: 'localized-text', max: 120 },
          { key: 'integrationsLead', label: 'Introducción', type: 'localized-rich-text',
            max: 600, optional: true, hideable: true },
          { key: 'integrations', label: 'Capacidades', type: 'localized-object-list',
            minItems: 1, maxItems: 8, itemLabel: 'Capacidad', itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 100 },
              { key: 'description', label: 'Descripción', type: 'rich-text', max: 420 },
            ] },
            custom('contactAction', 'Texto del enlace a Contacto'),
        ],
      },
    ],
  },
  experience: {
    id: 'experience',
    label: 'Experiencia',
    seal: sectionSeals.experience,
    anchor: 'experience',
    order: 6,
    surfaces: ['home'],
    hint: 'Encabezado de experiencia.',
    groups: [
      headerGroup(),
      closing,
      { title: 'Currículum', fields: [
        custom('cvAction', 'Texto del botón de descarga'),
        { key: 'cvFile', label: 'Archivo del CV', type: 'pdf', optional: true, hideable: true,
          hint: 'Sube un PDF o elígelo de la biblioteca. Si falta en este idioma, el botón público se muestra deshabilitado.' },
      ] },
    ],
  },
  projects: {
    id: 'projects',
    label: 'Proyectos',
    seal: sectionSeals.projects,
    anchor: 'projects',
    order: 7,
    surfaces: ['home', 'projects-index'],
    hint: 'Inicio e índice de proyectos.',
    groups: [
      headerGroup('En Inicio.'),
      moreGroup,
      { title: 'Catálogo', fields: [custom('viewAction', 'Texto del botón de acceso al catálogo')] },
      ...indexGroups('proyectos'),
    ],
  },
  education: {
    id: 'education',
    label: 'Educación',
    seal: sectionSeals.education,
    anchor: 'education',
    order: 8,
    surfaces: ['home'],
    hint: 'Encabezado de educación.',
    groups: [headerGroup(), closing],
  },
  certifications: {
    id: 'certifications',
    label: 'Certificaciones',
    seal: sectionSeals.certifications,
    anchor: 'certifications',
    order: 9,
    surfaces: ['home'],
    hint: 'Encabezado de certificaciones.',
    groups: [headerGroup(), closing],
  },
  blog: {
    id: 'blog',
    label: 'Blog',
    seal: sectionSeals.blog,
    anchor: 'blog',
    order: 10,
    surfaces: ['home', 'blog-index', 'articles'],
    hint: 'Inicio e índice del blog.',
    groups: [headerGroup('En Inicio.'), { title: 'Enlace', fields: [custom('viewAction', 'Texto del botón de acceso al blog')] }, ...indexGroups('blog')],
  },
  reviews: {
    id: 'reviews',
    label: 'Reseñas',
    seal: sectionSeals.reviews,
    anchor: 'testimonials',
    order: 11,
    surfaces: ['home', 'reviews-index'],
    hint: 'Inicio e índice de reseñas.',
    groups: [headerGroup(), { title: 'Invitación a escribir una reseña', fields: [
      { key: 'inviteTitle', label: 'Título de la invitación', type: 'localized-text', max: 160 },
      { key: 'inviteBody', label: 'Descripción de la invitación', type: 'localized-text', max: 600 },
      { key: 'inviteAction', label: 'Texto del botón', type: 'localized-text', max: 80 },
    ] }, ...indexGroups('resenas')],
  },
  contact: {
    id: 'contact',
    label: 'Contacto',
    seal: sectionSeals.contact,
    anchor: 'contact',
    order: 12,
    surfaces: ['home'],
    hint: 'Presentación y etiquetas.',
    groups: [
      headerGroup('Los datos de contacto se editan en Ajustes.'),
      {
        title: 'Presentación de contacto',
        fields: [
          { ...custom('question', 'Subtítulo', 240, 'Aparece encima de los canales de contacto.'), hideable: true },
          { key: 'paragraph', label: 'Descripción', type: 'localized-rich-text', max: 1200, optional: true, hideable: true },
          { key: 'badges', label: 'Etiquetas', type: 'localized-list', minItems: 0, maxItems: 6, max: 60, optional: true, hideable: true },
        ],
      },
      { title: 'Formulario', fields: [
        custom('formTitle', 'Título del formulario'), { ...custom('formDescription', 'Texto de apoyo', 360), hideable: true },
      ] },
    ],
  },
} satisfies Record<SectionId, SectionDefinition>

export const orderedSectionIds = [...sectionIds].sort(
  (a, b) => sectionDefinitions[a].order - sectionDefinitions[b].order,
)

export function sectionDefinition(id: unknown): SectionDefinition | null {
  return typeof id === 'string' && id in sectionDefinitions
    ? sectionDefinitions[id as SectionId]
    : null
}

export function sectionEditorTabs(definition: SectionDefinition | null) {
  const tabs = [{ id: 'home', label: 'Inicio' }]
  if (definition?.surfaces.some(surface => surface.endsWith('-index'))) {
    tabs.push({ id: definition.id, label: `Página de ${definition.label}` }, { id: 'seo', label: 'SEO' })
  }
  return tabs
}
