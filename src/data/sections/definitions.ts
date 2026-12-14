import { sectionIds, type SectionId } from '@/data/schemas/siteSection'

export type SectionSurface = 'home' | 'projects-index' | 'blog-index' | 'articles'

export type SectionFieldType =
  | 'localized-text'
  | 'localized-textarea'
  | 'localized-list'
  | 'localized-textarea-list'
  | 'localized-object-list'
  | 'localized-rich-text'
  | 'localized-rich-blocks'

export type SectionItemFieldType = 'text' | 'textarea' | 'string-list' | 'rich-text'

export type SectionItemField = {
  key: string
  label: string
  type: SectionItemFieldType
  hint?: string
  max?: number
  minItems?: number
  maxItems?: number
}

export type SectionField = {
  key: string
  label: string
  type: SectionFieldType
  hint?: string
  max?: number
  minItems?: number
  maxItems?: number
  fixed?: number
  itemLabel?: string
  itemFields?: SectionItemField[]
}

export type SectionGroup = {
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

const headerFields: SectionField[] = [
  { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
  { key: 'title', label: 'Título', type: 'localized-text', max: 120 },
  { key: 'lead', label: 'Entradilla', type: 'localized-rich-text' },
]

function headerGroup(hint?: string): SectionGroup {
  return { title: 'Encabezado', hint, fields: headerFields }
}

const moreGroup: SectionGroup = {
  title: 'Bloque «ver más»',
  hint: 'Solo en Inicio.',
  path: 'more',
  fields: [
    { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
    { key: 'title', label: 'Título', type: 'localized-text', max: 120 },
    { key: 'lead', label: 'Entradilla', type: 'localized-rich-text' },
  ],
}

function indexGroup(surface: 'proyectos' | 'blog'): SectionGroup {
  return {
    title: 'Página de índice',
    hint: `/${surface}/`,
    path: 'index',
    fields: [
      { key: 'eyebrow', label: 'Antetítulo del índice', type: 'localized-text', max: 80 },
      { key: 'title', label: 'Título del índice', type: 'localized-text', max: 120 },
      { key: 'lead', label: 'Entradilla del índice', type: 'localized-rich-text' },
      { key: 'meta.title', label: 'Título de metadatos', type: 'localized-text', max: 80 },
      {
        key: 'meta.description',
        label: 'Descripción de metadatos',
        type: 'localized-textarea',
        max: 160,
      },
    ],
  }
}

export const sectionDefinitions = {
  hero: {
    id: 'hero',
    label: 'Portada',
    seal: '零',
    anchor: 'top',
    order: 0,
    surfaces: ['home'],
    hint: 'Presentación y cifras.',
    groups: [
      {
        title: 'Presentación',
        hint: 'Nombre, cargo y disponibilidad se editan en Ajustes.',
        fields: [
          { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
          { key: 'statement', label: 'Declaración', type: 'localized-rich-text' },
        ],
      },
      {
        title: 'Cifras',
        hint: 'La segunda cifra lleva el color de acento.',
        fields: [
          {
            key: 'stats',
            label: 'Cifras de la portada',
            type: 'localized-object-list',
            fixed: 2,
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
    seal: '一',
    anchor: 'about',
    order: 1,
    surfaces: ['home'],
    hint: 'Biografía, ficha y roles.',
    groups: [
      {
        title: 'Encabezado',
        hint: 'El título y el énfasis se separan con una coma.',
        fields: [
          { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
          { key: 'title', label: 'Título', type: 'localized-text', max: 80 },
          { key: 'titleAccent', label: 'Énfasis del título', type: 'localized-text', max: 80 },
        ],
      },
      {
        title: 'Contenido',
        fields: [
          {
            key: 'body',
            label: 'Cuerpo de Sobre mí',
            type: 'localized-rich-blocks',
          },
        ],
      },
      {
        title: 'Ficha',
        fields: [
          {
            key: 'facts',
            label: 'Datos de la ficha',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 8,
            itemLabel: 'Pin',
            itemFields: [
              { key: 'label', label: 'Etiqueta', type: 'text', max: 80 },
              { key: 'value', label: 'Valor', type: 'text', max: 240 },
            ],
          },
        ],
      },
      {
        title: 'Roles',
        fields: [
          {
            key: 'roles',
            label: 'Roles',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 8,
            itemLabel: 'Rol',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text' },
            ],
          },
        ],
      },
    ],
  },
  services: {
    id: 'services',
    label: 'Servicios',
    seal: '二',
    anchor: 'services',
    order: 2,
    surfaces: ['home'],
    hint: 'Servicios principales y complementarios.',
    groups: [
      headerGroup(),
      {
        title: 'Rótulos y acción',
        fields: [
          { key: 'primaryLabel', label: 'Rótulo de servicios principales', type: 'localized-text', max: 80 },
          { key: 'complementaryLabel', label: 'Rótulo de servicios complementarios', type: 'localized-text', max: 80 },
          { key: 'ctaAction', label: 'Botón de contacto', type: 'localized-text', max: 80 },
        ],
      },
      {
        title: 'Servicios principales',
        hint: 'El primero se destaca. Máximo 6.',
        fields: [
          {
            key: 'primary',
            label: 'Servicios principales',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 6,
            itemLabel: 'Servicio principal',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text' },
              { key: 'scope', label: 'Alcance', type: 'string-list', max: 60, maxItems: 6 },
            ],
          },
        ],
      },
      {
        title: 'Servicios complementarios',
        hint: 'Máximo 8.',
        fields: [
          {
            key: 'complementary',
            label: 'Servicios complementarios',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 8,
            itemLabel: 'Servicio complementario',
            itemFields: [
              { key: 'title', label: 'Título', type: 'text', max: 120 },
              { key: 'description', label: 'Descripción', type: 'rich-text' },
              { key: 'scope', label: 'Alcance', type: 'string-list', max: 60, maxItems: 6 },
            ],
          },
        ],
      },
    ],
  },
  skills: {
    id: 'skills',
    label: 'Habilidades',
    seal: '三',
    anchor: 'skills',
    order: 3,
    surfaces: ['home'],
    hint: 'Áreas de trabajo y prácticas.',
    groups: [
      headerGroup(),
      {
        title: 'Áreas',
        hint: 'La primera área se abre por defecto.',
        fields: [
          {
            key: 'areas',
            label: 'Áreas de trabajo',
            type: 'localized-object-list',
            fixed: 5,
            itemLabel: 'Área',
            itemFields: [
              { key: 'label', label: 'Etiqueta', type: 'text', max: 80 },
              { key: 'detail', label: 'Detalle', type: 'text', max: 80 },
              { key: 'decision', label: 'Decisión', type: 'text', max: 160 },
              { key: 'what', label: 'Descripción', type: 'rich-text' },
            ],
          },
        ],
      },
      {
        title: 'Prácticas',
        hint: 'Los iconos se mantienen en su posición.',
        fields: [
          {
            key: 'practices',
            label: 'Prácticas transversales',
            type: 'localized-object-list',
            fixed: 3,
            itemLabel: 'Práctica',
            itemFields: [
              { key: 'label', label: 'Etiqueta', type: 'text', max: 80 },
              { key: 'what', label: 'Descripción', type: 'rich-text' },
            ],
          },
        ],
      },
    ],
  },
  stack: {
    id: 'stack',
    label: 'Stack',
    seal: '四',
    anchor: 'stack',
    order: 4,
    surfaces: ['home'],
    hint: 'Encabezado del stack.',
    groups: [
      headerGroup(),
    ],
  },
  experience: {
    id: 'experience',
    label: 'Experiencia',
    seal: '五',
    anchor: 'experience',
    order: 5,
    surfaces: ['home'],
    hint: 'Encabezado de experiencia.',
    groups: [
      headerGroup(),
    ],
  },
  projects: {
    id: 'projects',
    label: 'Proyectos',
    seal: '六',
    anchor: 'projects',
    order: 6,
    surfaces: ['home', 'projects-index'],
    hint: 'Inicio e índice de proyectos.',
    groups: [
      headerGroup('En Inicio.'),
      moreGroup,
      indexGroup('proyectos'),
    ],
  },
  education: {
    id: 'education',
    label: 'Educación',
    seal: '七',
    anchor: 'education',
    order: 7,
    surfaces: ['home'],
    hint: 'Encabezado de educación.',
    groups: [headerGroup()],
  },
  certifications: {
    id: 'certifications',
    label: 'Certificaciones',
    seal: '八',
    anchor: 'certifications',
    order: 8,
    surfaces: ['home'],
    hint: 'Encabezado de certificaciones.',
    groups: [headerGroup()],
  },
  blog: {
    id: 'blog',
    label: 'Blog',
    seal: '九',
    anchor: 'blog',
    order: 9,
    surfaces: ['home', 'blog-index', 'articles'],
    hint: 'Inicio e índice del blog.',
    groups: [headerGroup('En Inicio.'), indexGroup('blog')],
  },
  reviews: {
    id: 'reviews',
    label: 'Reseñas',
    seal: '十',
    anchor: 'testimonials',
    order: 10,
    surfaces: ['home'],
    hint: 'Encabezado de reseñas.',
    groups: [headerGroup()],
  },
  contact: {
    id: 'contact',
    label: 'Contacto',
    seal: '十一',
    anchor: 'contact',
    order: 11,
    surfaces: ['home'],
    hint: 'Presentación y etiquetas.',
    groups: [
      headerGroup('Los datos de contacto se editan en Ajustes.'),
      {
        title: 'Texto de contacto',
        fields: [
          { key: 'question', label: 'Pregunta principal', type: 'localized-text', max: 240 },
          { key: 'paragraph', label: 'Párrafo', type: 'localized-rich-text' },
          { key: 'badges', label: 'Etiquetas', type: 'localized-list', minItems: 1, maxItems: 6, max: 60 },
        ],
      },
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

export function sectionSurfaceLabel(surface: SectionSurface, definition: SectionDefinition): string {
  switch (surface) {
    case 'home':
      return `Inicio · #${definition.anchor}`
    case 'projects-index':
      return '/proyectos/'
    case 'blog-index':
      return '/blog/'
    case 'articles':
      return 'Artículos'
  }
}
