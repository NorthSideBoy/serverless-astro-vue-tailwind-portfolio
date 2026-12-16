import type { IconName } from '@/components/ui/icon-names'
import type { ArticleBlockType } from '@/data/schemas/article'

export const blockMeta: Record<ArticleBlockType, { label: string; icon: IconName; hint: string }> = {
  paragraph: { label: 'Párrafo', icon: 'type', hint: 'Texto de lectura.' },
  heading: { label: 'Encabezado', icon: 'heading-2', hint: 'Título de sección con ancla opcional.' },
  quote: { label: 'Cita', icon: 'quote', hint: 'Cita con atribución opcional.' },
  list: { label: 'Lista', icon: 'list', hint: 'Lista con viñetas o numeración y anidamiento.' },
  code: { label: 'Código', icon: 'code', hint: 'Bloque de código con lenguaje y etiqueta.' },
  image: { label: 'Imagen', icon: 'image', hint: 'Imagen de cuerpo con texto alternativo.' },
  gallery: { label: 'Galería', icon: 'gallery-horizontal', hint: 'Dos o tres columnas de imágenes.' },
  callout: { label: 'Aviso', icon: 'message-square', hint: 'Nota, consejo, advertencia o importancia.' },
  divider: { label: 'Separador', icon: 'separator-horizontal', hint: 'Línea de pausa entre bloques.' },
  table: { label: 'Tabla', icon: 'table', hint: 'Tabla con cabecera opcional.' },
  embed: { label: 'Incrustado', icon: 'video', hint: 'YouTube, Vimeo, CodePen o CodeSandbox.' },
  file: { label: 'Archivo', icon: 'file', hint: 'Descarga o recurso enlazado.' },
  footnotes: { label: 'Notas al pie', icon: 'message-square', hint: 'Definiciones de notas; debe ser el último bloque.' },
}

export const blockTypes = Object.keys(blockMeta) as ArticleBlockType[]

export type BlockTransformKind =
  | 'heading-2'
  | 'heading-3'
  | 'heading-4'
  | 'bullet-list'
  | 'ordered-list'
  | 'quote'
  | 'code'

export function textNode(text = ''): { type: 'text'; text: string } {
  return { type: 'text', text }
}

export function defaultBlock(type: ArticleBlockType): Record<string, unknown> {
  switch (type) {
    case 'paragraph':
      return { type, segments: [textNode('')] }
    case 'heading':
      return { type, level: 2, segments: [textNode('')] }
    case 'quote':
      return { type, segments: [textNode('')] }
    case 'list':
      return { type, ordered: false, items: [{ segments: [textNode('')] }] }
    case 'code':
      return { type, lang: 'ts', label: '', code: '' }
    case 'image':
      return { type, src: '', alt: '', aspect: 'original', fit: 'cover' }
    case 'gallery':
      return { type, columns: 2, aspect: 'original', fit: 'contain', items: [
        { src: '', alt: '' },
        { src: '', alt: '' },
      ] }
    case 'callout':
      return { type, tone: 'note', segments: [textNode('')] }
    case 'divider':
      return { type }
    case 'table':
      return { type, rows: [
        { cells: [{ segments: [textNode('')] }, { segments: [textNode('')] }] },
        { cells: [{ segments: [textNode('')] }, { segments: [textNode('')] }] },
      ] }
    case 'embed':
      return { type, provider: 'youtube', url: '', title: '' }
    case 'file':
      return { type, src: '', label: '' }
    case 'footnotes':
      return { type, items: [{ id: 'nota-1', segments: [textNode('')] }] }
  }
}

export const blockGroups: { title: string; types: ArticleBlockType[] }[] = [
  { title: 'Texto', types: ['paragraph', 'heading', 'quote', 'list', 'callout'] },
  { title: 'Medios', types: ['image', 'gallery', 'embed', 'file'] },
  { title: 'Datos', types: ['table', 'code'] },
  { title: 'Estructura', types: ['divider', 'footnotes'] },
]
