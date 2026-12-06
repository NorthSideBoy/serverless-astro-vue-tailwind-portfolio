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
  hint: 'Cierre de la sección de Proyectos en Inicio. No aparece en /proyectos/.',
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
    hint: `Encabezado y metadatos de /${surface}/. No cambia la sección de Inicio.`,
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
    hint: 'Nombre, rol y disponibilidad se editan en Ajustes. Aquí se edita el texto de la portada y la franja de cifras.',
    groups: [
      {
        title: 'Portada',
        hint: 'El H1 usa el alias de Ajustes; el subtítulo y el rol también vienen de Ajustes.',
        fields: [
          { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
          { key: 'statement', label: 'Declaración', type: 'localized-rich-text' },
          { key: 'primary', label: 'Botón principal', type: 'localized-text', max: 60 },
          { key: 'secondary', label: 'Botón secundario', type: 'localized-text', max: 60 },
        ],
      },
      {
        title: 'Cifras',
        hint: 'El diseño reserva exactamente dos cifras. La segunda recibe el color de acento.',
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
    hint: 'Encabezado, párrafos, ficha y roles. El nombre y el rol vienen de Ajustes.',
    groups: [
      {
        title: 'Encabezado',
        hint: 'El diseño coloca una coma después del título y continúa con el énfasis. Ejemplo: título «Hola», énfasis «soy Said».',
        fields: [
          { key: 'eyebrow', label: 'Antetítulo', type: 'localized-text', max: 80 },
          { key: 'title', label: 'Título', type: 'localized-text', max: 80 },
          { key: 'titleAccent', label: 'Énfasis del título', type: 'localized-text', max: 80 },
        ],
      },
      {
        title: 'Contenido',
        hint: 'Cuerpo del capítulo con párrafos, listas, citas, avisos y separadores. Usa negritas y enlaces desde la barra del editor.',
        fields: [
          {
            key: 'body',
            label: 'Cuerpo de Sobre mí',
            type: 'localized-rich-blocks',
          },
          { key: 'recordLabel', label: 'Rótulo de la ficha', type: 'localized-text', max: 80 },
        ],
      },
      {
        title: 'Ficha',
        hint: 'Datos breves que forman la ficha técnica.',
        fields: [
          {
            key: 'facts',
            label: 'Hechos',
            type: 'localized-object-list',
            minItems: 1,
            maxItems: 8,
            itemLabel: 'Hecho',
            itemFields: [
              { key: 'label', label: 'Etiqueta', type: 'text', max: 80 },
              { key: 'value', label: 'Valor', type: 'text', max: 240 },
            ],
          },
        ],
      },
      {
        title: 'Roles',
        hint: 'Responsabilidades que aparecen al cierre del capítulo.',
        fields: [
          { key: 'rolesLabel', label: 'Rótulo de roles', type: 'localized-text', max: 80 },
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
    hint: 'Encabezado, rótulos y las dos listas de servicios con sus descripciones y alcance.',
    groups: [
      headerGroup('El título y la entradilla abren el capítulo de Servicios.'),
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
        hint: 'El primer servicio es el destacado del capítulo. Puedes añadir hasta seis.',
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
        hint: 'Servicios secundarios que completan la oferta. Puedes añadir hasta ocho.',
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
    hint: 'Encabezado, rótulos, las cinco áreas y las tres prácticas. Colores, iconos y área activa siguen en código.',
    groups: [
      headerGroup('El título y la entradilla abren el capítulo de Habilidades.'),
      {
        title: 'Rótulos y acción',
        fields: [
          { key: 'areasLabel', label: 'Rótulo de áreas', type: 'localized-text', max: 80 },
          { key: 'areasAction', label: 'Rótulo del área seleccionada', type: 'localized-text', max: 80 },
          { key: 'practicesLabel', label: 'Rótulo de prácticas', type: 'localized-text', max: 80 },
          { key: 'closeAction', label: 'Botón de cierre', type: 'localized-text', max: 80 },
        ],
      },
      {
        title: 'Áreas',
        hint: 'El diseño usa exactamente cinco áreas. El orden define los tabs y el área activa por defecto.',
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
        hint: 'El diseño usa exactamente tres prácticas. Los iconos se mantienen por posición.',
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
    hint: 'Encabezado y rótulos de la franja. Los grupos y las tecnologías se editan en sus módulos.',
    groups: [
      headerGroup('El título y la entradilla presentan el stack técnico.'),
      {
        title: 'Rótulos de la franja',
        hint: 'Texto que acompaña al recuento de tecnologías y áreas dentro del panel.',
        fields: [
          { key: 'technologiesLabel', label: 'Rótulo de tecnologías', type: 'localized-text', max: 40 },
          { key: 'areasLabel', label: 'Rótulo de áreas', type: 'localized-text', max: 40 },
          { key: 'coreLabel', label: 'Rótulo de núcleo', type: 'localized-text', max: 40 },
        ],
      },
    ],
  },
  experience: {
    id: 'experience',
    label: 'Experiencia',
    seal: '五',
    anchor: 'experience',
    order: 5,
    surfaces: ['home'],
    hint: 'Encabezado y rótulos visibles. Las entradas se editan en Experiencia.',
    groups: [
      headerGroup('El título y la entradilla presentan el historial.'),
      {
        title: 'Rótulos y acción',
        hint: 'Botón de CV y rótulos de los vínculos que aparecen bajo cada entrada.',
        fields: [
          { key: 'cv', label: 'Botón de CV', type: 'localized-text', max: 60 },
          { key: 'projectLabel', label: 'Proyecto vinculado (singular)', type: 'localized-text', max: 60 },
          { key: 'projectsLabel', label: 'Proyectos vinculados (plural)', type: 'localized-text', max: 60 },
          { key: 'reviewLabel', label: 'Reseña vinculada (singular)', type: 'localized-text', max: 60 },
          { key: 'reviewsLabel', label: 'Reseñas vinculadas (plural)', type: 'localized-text', max: 60 },
        ],
      },
    ],
  },
  projects: {
    id: 'projects',
    label: 'Proyectos',
    seal: '六',
    anchor: 'projects',
    order: 6,
    surfaces: ['home', 'projects-index'],
    hint: 'Encabezado de Inicio, bloque «ver más» y encabezado de /proyectos/.',
    groups: [
      headerGroup('Encabezado de la sección de Proyectos en Inicio.'),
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
    hint: 'Encabezado del capítulo. Las entradas se editan en Educación.',
    groups: [headerGroup('El título y la entradilla presentan la formación.')],
  },
  certifications: {
    id: 'certifications',
    label: 'Certificaciones',
    seal: '八',
    anchor: 'certifications',
    order: 8,
    surfaces: ['home'],
    hint: 'Encabezado del capítulo. Las entradas se editan en Certificaciones.',
    groups: [headerGroup('El título y la entradilla presentan las credenciales.')],
  },
  blog: {
    id: 'blog',
    label: 'Blog',
    seal: '九',
    anchor: 'blog',
    order: 9,
    surfaces: ['home', 'blog-index', 'articles'],
    hint: 'Encabezado de Inicio y encabezado de /blog/. La firma de los artículos se edita en Ajustes.',
    groups: [headerGroup('Encabezado del teaser de Blog en Inicio.'), indexGroup('blog')],
  },
  reviews: {
    id: 'reviews',
    label: 'Reseñas',
    seal: '十',
    anchor: 'testimonials',
    order: 10,
    surfaces: ['home'],
    hint: 'Encabezado del capítulo. Las reseñas se moderan en Reseñas.',
    groups: [headerGroup('El título y la entradilla presentan los testimonios.')],
  },
  contact: {
    id: 'contact',
    label: 'Contacto',
    seal: '十一',
    anchor: 'contact',
    order: 11,
    surfaces: ['home'],
    hint: 'Encabezado y texto de contacto. Email, teléfono, WhatsApp y redes se editan en Ajustes.',
    groups: [
      headerGroup('El título y la entradilla abren el capítulo de Contacto.'),
      {
        title: 'Texto de contacto',
        fields: [
          { key: 'question', label: 'Pregunta principal', type: 'localized-text', max: 240 },
          { key: 'paragraph', label: 'Párrafo', type: 'localized-rich-text' },
          { key: 'badges', label: 'Etiquetas', type: 'localized-list' },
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
