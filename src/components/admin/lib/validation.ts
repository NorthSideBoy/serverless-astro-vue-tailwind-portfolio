import { collectionSchemas, type CollectionName } from '@/data/schemas/registry'
import type { core } from 'zod'

const labels: Record<string, string> = {
  id: 'Identificador',
  slug: 'Slug',
  sectionId: 'Sección',
  credentialId: 'ID de la credencial',
  schemaVersion: 'Versión del esquema',
  contentUpdatedAt: 'Última actualización editorial',
  order: 'Orden',
  title: 'Título',
  subtitle: 'Subtítulo',
  name: 'Nombre',
  summary: 'Resumen',
  description: 'Descripción',
  lead: 'Introducción',
  eyebrow: 'Antetítulo',
  note: 'Nota',
  identity: 'Identidad',
  personName: 'Nombre profesional',
  alternateName: 'Alias',
  jobTitle: 'Cargo para buscadores',
  availability: 'Disponibilidad',
  contact: 'Contacto',
  socials: 'Redes',
  phone: 'Teléfono',
  whatsapp: 'WhatsApp',
  short: 'Ubicación corta',
  locality: 'Localidad',
  country: 'Código de país',
  timezone: 'Zona horaria',
  footer: 'Pie de página',
  tagline: 'Lema',
  copyright: 'Copyright',
  seo: 'SEO',
  ogImageAlt: 'Texto alternativo de la imagen social',
  more: 'Bloque «ver más»',
  question: 'Subtítulo',
  paragraph: 'Descripción',
  statement: 'Texto de presentación', body: 'Biografía', stats: 'Cifras', facts: 'Ficha',
  primary: 'Servicios principales', complementary: 'Servicios complementarios', scope: 'Alcance',
  practices: 'Prácticas', areas: 'Áreas', decision: 'Título del contenido', what: 'Descripción',
  detail: 'Texto secundario', closing: 'Cierre',
  cvFile: 'Archivo del CV', cvAction: 'Botón de descarga',
  inviteTitle: 'Título de la invitación', inviteBody: 'Descripción de la invitación', inviteAction: 'Botón de invitación',
  viewAction: 'Texto del botón', contactAction: 'Enlace a Contacto', projectsAction: 'Enlace a Proyectos',
  formTitle: 'Título del formulario', formDescription: 'Texto de apoyo', rolesTitle: 'Título de roles',
  factsTitle: 'Título de la ficha', areasTitle: 'Título de áreas', practicesTitle: 'Título de prácticas',
  badges: 'Etiquetas',
  primaryLabel: 'Rótulo de servicios principales',
  complementaryLabel: 'Rótulo de servicios complementarios',
  ctaAction: 'Botón de contacto',
  methodTitle: 'Título del método de trabajo', method: 'Método de trabajo',
  toolsTitle: 'Título de herramientas', tools: 'Grupos de herramientas',
  integrationsTitle: 'Título de integraciones', integrationsLead: 'Introducción a las integraciones',
  integrations: 'Capacidades de IA',
  org: 'Organización',
  role: 'Rol',
  institution: 'Institución',
  institutionHref: 'Enlace de la institución',
  provider: 'Proveedor',
  href: 'Enlace',
  location: 'Ubicación',
  startYear: 'Año de inicio',
  endYear: 'Año de fin',
  startMonth: 'Mes de inicio',
  endMonth: 'Mes de fin',
  issuedMonth: 'Mes de emisión',
  status: 'Estado',
  scheduledFor: 'Programación',
  locale: 'Idioma',
  featured: 'Destacado',
  collaboration: 'Colaboración',
  visibility: 'Visibilidad',
  context: 'Contexto',
  platforms: 'Plataformas',
  repos: 'Repositorios',
  meta: 'Metadato',
  code: 'Código',
  lang: 'Lenguaje',
  category: 'Categoría',
  excerpt: 'Extracto',
  publishedAt: 'Fecha de publicación',
  updatedAt: 'Fecha de actualización',
  quote: 'Testimonio',
  approved: 'Aprobada',
  author: 'Autor',
  email: 'Correo',
  photoUrl: 'Foto',
  photo: 'Foto',
  roles: 'Roles',
  anchorId: 'Ancla pública',
  source: 'Origen',
  authorUid: 'UID del autor',
  experienceIds: 'Experiencias relacionadas',
  projectIds: 'Proyectos relacionados',
  createdAt: 'Creado',
  copy: 'Textos',
  moreEyebrow: 'Antetítulo de «ver más»',
  moreTitle: 'Título de «ver más»',
  moreLead: 'Entradilla de «ver más»',
  index: 'Página de índice',
  alt: 'Texto alternativo',
  dark: 'Variante oscura',
  light: 'Variante clara',
  darkSrc: 'Fuente oscura',
  src: 'Fuente',
  width: 'Ancho',
  height: 'Alto',
  type: 'Tipo',
  stackGroupId: 'Grupo del stack',
  icon: 'Icono',
  customIcon: 'Icono propio',
  hoverColor: 'Color de hover',
  core: 'Tecnología principal',
  tag: 'Etiqueta',
  translations: 'Traducciones',
  blocks: 'Bloques',
  cover: 'Portada',
  media: 'Medio',
  links: 'Enlaces',
  tech: 'Tecnologías',
  bullets: 'Logros',
  initials: 'Iniciales',
  label: 'Etiqueta',
  segments: 'Texto',
  marks: 'Formato',
  text: 'Texto',
  children: 'Contenido',
  items: 'Elementos',
  rows: 'Filas',
  cells: 'Celdas',
  head: 'Cabecera',
  align: 'Alineación',
  cite: 'Cita',
  level: 'Nivel',
  ordered: 'Numerada',
  start: 'Inicio',
  filename: 'Archivo',
  caption: 'Pie',
  credit: 'Crédito',
  fit: 'Ajuste',
  focus: 'Foco',
  zoom: 'Zoom',
  darkFocus: 'Foco (tema oscuro)',
  darkZoom: 'Zoom (tema oscuro)',
  photoFocus: 'Foco de la foto',
  photoZoom: 'Zoom de la foto',
  display: 'Ancho',
  columns: 'Columnas',
  tone: 'Tono',
  divider: 'Separador',
  table: 'Tabla',
  embed: 'Incrustado',
  url: 'URL',
  aspect: 'Proporción',
  file: 'Archivo',
  download: 'Descarga',
  footnotes: 'Notas',
  snapshot: 'Versión',
  value: 'Valor',
}

export function pathLabel(path: string): string {
  const segments = path.split('.').filter(Boolean)
  if (segments[0] === 'copy') {
    return segments.slice(1).map(part => /^\d+$/.test(part) ? String(Number(part) + 1)
      : part === 'es' || part === 'en' ? part.toUpperCase() : labels[part] ?? 'Contenido').join(' · ')
  }
  const localeIndex = segments.findIndex((segment) => segment === 'es' || segment === 'en')
  const last = segments.at(-1) ?? ''
  const key = last === 'es' || last === 'en' ? segments.at(-2) ?? '' : last
  const parents = segments
    .filter((segment) => segment !== 'es' && segment !== 'en' && !/^\d+$/.test(segment))
    .slice(0, -1)
    .map((segment) => labels[segment] ?? segment)
  const prefix = localeIndex >= 0 ? (segments[localeIndex] === 'es' ? 'ES' : 'EN') : ''
  return [prefix, ...parents, labels[key] ?? key].filter(Boolean).join(' · ')
}

export type FieldErrors = Record<string, string[]>

const messageTranslations: [RegExp, string][] = [
  [/^Too small: expected array to have >=2 items/i, 'Añade al menos dos elementos.'],
  [/^Invalid input: expected array/i, 'Revisa el formato de este contenido.'],
  [/^Invalid option:/i, 'Selecciona un valor válido.'],
  [/^Invalid input$/i, 'Revisa el formato del contenido.'],
  [/^Invalid UUID$/i, 'El identificador no es válido.'],
  [/^Expected a kebab-case anchor/i, 'Usa un ancla con letras minúsculas y guiones.'],
  [/^Expected a mailto URL/i, 'Escribe una dirección válida con el prefijo mailto:.'],
  [/^Too small: expected string to have >=1 characters/i, 'Este campo es obligatorio.'],
  [/^Too small: expected array to have >=1 items/i, 'Añade al menos un elemento.'],
  [/^Too small: expected string to have >=/i, 'El texto es demasiado corto.'],
  [/^Too small: expected number to be >=1900/i, 'El año debe ser 1900 o posterior.'],
  [/^Too big: expected string to have <=/i, 'El texto es demasiado largo.'],
  [/^Too big: expected array to have <=/i, 'Hay demasiados elementos.'],
  [/expected string, received undefined/i, 'Falta este campo.'],
  [/expected object, received undefined/i, 'Este campo es obligatorio.'],
  [/expected array, received undefined/i, 'Añade al menos un elemento.'],
  [/expected string, received null/i, 'Este campo no puede estar vacío.'],
  [/expected object, received null/i, 'Este bloque no puede estar vacío.'],
  [/expected array, received null/i, 'Esta lista no puede estar vacía.'],
  [/expected number, received nan/i, 'Introduce un número válido.'],
  [/expected boolean, received undefined/i, 'Falta este valor.'],
  [/^Invalid input: expected string/i, 'El valor debe ser texto.'],
  [/^Invalid input: expected number/i, 'El valor debe ser un número.'],
  [/^Invalid input: expected boolean/i, 'El valor debe ser verdadero o falso.'],
  [/Expected a lowercase kebab-case slug/i, 'Usa minúsculas, números y guiones.'],
  [/Expected an R2 image path starting with \/images\//i, 'La ruta debe empezar por /images/.'],
  [/Expected an R2 file path starting with \/files\//i, 'La ruta debe empezar por /files/.'],
  [/Expected YYYY-MM-DD/i, 'Usa el formato AAAA-MM-DD.'],
  [/Expected YYYY-MM/i, 'Usa el formato AAAA-MM.'],
  [/Expected a real calendar date/i, 'La fecha no es válida.'],
  [/Expected an image aspect ratio/i, 'Selecciona una proporción válida, por ejemplo 16/10.'],
  [/Expected an image focus between 0 and 100/i, 'El foco debe estar entre 0 y 100 %.'],
  [/Expected an image zoom between 1 and 3/i, 'El zoom debe estar entre 1× y 3×.'],
  [/Expected an https URL/i, 'La URL debe empezar por https://.'],
  [/Expected a local route starting with a single \//i, 'Usa una ruta local que empiece por /.'],
  [/Expected a six-digit hex color/i, 'Usa un color hexadecimal de seis dígitos (#RRGGBB).'],
  [/Expected a Firebase UID or a kebab-case slug/i, 'Usa un identificador válido.'],
  [/Expected a UUID v4/i, 'Usa un identificador UUID v4 válido.'],
  [/An article needs at least one translation/i, 'El artículo necesita al menos una traducción.'],
  [/Cover alt text needs at least one language/i, 'El texto alternativo necesita al menos un idioma.'],
  [/Cover width and height must be provided together/i, 'El ancho y el alto deben ir juntos.'],
  [/Private projects cannot have repositories/i, 'Los proyectos privados no admiten repositorios.'],
  [/Repository URLs cannot contain duplicates/i, 'No repitas la URL de un repositorio.'],
  [/Project links cannot duplicate repository URLs/i, 'Esta URL ya está vinculada como repositorio.'],
  [/Technology references cannot contain duplicates/i, 'No repitas tecnologías.'],
  [/Experience references cannot contain duplicates/i, 'No repitas experiencias.'],
  [/Project references cannot contain duplicates/i, 'No repitas proyectos.'],
  [/^Unrecognized key/i, 'Este campo no pertenece a esta sección.'],
  [/^Invalid email/i, 'El correo no es válido.'],
  [/^Use the international number/i, 'Usa el número internacional sin + ni espacios.'],
  [/^Duplicate block id/i, 'Hay un ID de bloque duplicado.'],
  [/Heading anchor .* is reserved/i, 'Ese ancla está reservada por la página.'],
  [/Duplicate heading anchor/i, 'Hay un ancla de encabezado duplicada.'],
  [/Footnote reference .* has no matching note/i, 'La referencia a nota no tiene definición.'],
  [/Footnote .* is referenced .* times/i, 'Cada nota debe referenciarse una sola vez.'],
  [/Footnote .* is never referenced/i, 'Hay una nota sin referencia en el texto.'],
  [/footnotes block must be the last block/i, 'El bloque de notas debe ser el último.'],
  [/An article can have at most one footnotes block/i, 'Solo puede haber un bloque de notas.'],
  [/Table row has .* cells/i, 'Todas las filas deben tener las mismas celdas.'],
  [/Table head must have the same number/i, 'La cabecera debe tener las mismas celdas.'],
  [/URL does not match the .* provider/i, 'La URL no corresponde al proveedor elegido.'],
  [/Only technologies can appear in the Stack/i, 'Solo las tecnologías pueden estar en el Stack.'],
  [/Technologies require an https link/i, 'La tecnología necesita un enlace https.'],
  [/Stack technologies require an icon key or a custom SVG/i, 'Añade un icono para el Stack.'],
  [/Only Stack technologies use custom icons/i, 'El icono propio solo se usa en el Stack.'],
  [/Stack technologies require hover colors for both themes/i, 'Añade los dos colores de hover.'],
  [/Only Stack technologies use hover colors/i, 'Los colores de hover solo se usan en el Stack.'],
  [/startMonth must be present when endMonth is set/i, 'Añade el mes de inicio del periodo.'],
  [/endMonth must be greater than or equal to startMonth/i, 'El mes de fin no puede ser anterior al de inicio.'],
  [/endYear must be greater than or equal to startYear/i, 'El año de fin no puede ser anterior al de inicio.'],
  [/updatedAt must be greater than or equal to publishedAt/i, 'La actualización no puede ser anterior a la publicación.'],
  [/A review can link to at most three records/i, 'Una reseña puede enlazar como máximo tres registros.'],
]

export function humanizeIssueMessage(message: string): string {
  for (const [pattern, replacement] of messageTranslations) {
    if (pattern.test(message)) return replacement
  }
  return message
}

export function issuesFor(collection: CollectionName, data: Record<string, unknown>): core.$ZodIssue[] {
  const result = collectionSchemas[collection].element.safeParse(data)
  return result.success ? [] : result.error.issues
}

function issueMessage(issue: core.$ZodIssue) {
  if (issue.path.at(-1) === 'segments' && issue.code === 'too_small') return 'Escribe el texto del bloque.'
  if (issue.path.at(-1) === 'src' && /R2 (?:image|file) path/i.test(issue.message)) {
    if (issue.path.includes('cover')) return 'Añade una imagen de portada.'
    if (/\/files\//.test(issue.message)) return 'Selecciona o sube un archivo.'
    return 'Sube o selecciona una imagen.'
  }
  return humanizeIssueMessage(issue.message)
}

export function fieldErrors(issues: readonly core.$ZodIssue[]): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of issues) {
    // Individual marks and text nodes are edited in a single rich-text control.
    const segments = issue.path.indexOf('segments')
    const inline = issue.path[0] === 'copy' ? issue.path.findIndex(part =>
      ['lead', 'statement', 'paragraph', 'description', 'what', 'closing'].includes(String(part))) : -1
    const end = segments >= 0 ? segments + 1 : inline >= 0 ? inline + 1 : issue.path.length
    const key = issue.path.slice(0, end).join('.')
    if (!key) continue
    errors[key] ??= []
    const message = issueMessage(issue)
    if (errors[key]!.length < 3 && !errors[key]!.includes(message)) errors[key]!.push(message)
  }
  return errors
}

export function rootIssues(issues: readonly core.$ZodIssue[]): core.$ZodIssue[] {
  return issues.filter((issue) => issue.path.length === 0)
}

export function errorFor(errors: FieldErrors, path: string): string {
  return errors[path]?.join(' · ') ?? ''
}

export function issueSummary(issues: readonly core.$ZodIssue[], limit = 4): string {
  const shown = issues.slice(0, limit).map((issue) => {
    const label = issue.path.length ? pathLabel(issue.path.join('.')) : 'Documento'
    return `${label}: ${issueMessage(issue)}`
  }).join(' · ')
  const remaining = issues.length - limit
  return remaining > 0 ? `${shown} · y ${remaining} ${remaining === 1 ? 'problema más' : 'problemas más'}` : shown
}
