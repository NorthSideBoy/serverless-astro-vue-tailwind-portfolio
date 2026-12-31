import type { MediaKind, MediaScope } from './mediaApi'

/**
 * Client-side upload vocabulary that mirrors the media Worker. Keeping the
 * accepted MIME types here avoids accepting files the Worker will reject.
 */
export const UPLOAD_MIME_TYPES = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
} as const

const EXTENSION_MIME: Record<string, string> = {
  png: UPLOAD_MIME_TYPES.png,
  jpg: UPLOAD_MIME_TYPES.jpeg,
  jpeg: UPLOAD_MIME_TYPES.jpeg,
  webp: UPLOAD_MIME_TYPES.webp,
  avif: UPLOAD_MIME_TYPES.avif,
  svg: UPLOAD_MIME_TYPES.svg,
  pdf: UPLOAD_MIME_TYPES.pdf,
}

export type UploadFileLike = { name: string; type: string }

/** Declared MIME when present; otherwise inferred from the file extension. */
export function mediaMimeForFile(file: UploadFileLike): string {
  const declared = file.type.toLowerCase().split(';')[0]?.trim() ?? ''
  if (declared) return declared
  const name = file.name.toLowerCase()
  const dot = name.lastIndexOf('.')
  if (dot < 0) return ''
  return EXTENSION_MIME[name.slice(dot + 1)] ?? ''
}

export function acceptedUploadMimes(kind: MediaKind, scope?: MediaScope): string[] {
  if (kind === 'file') return [UPLOAD_MIME_TYPES.pdf]
  if (kind === 'svg') return [UPLOAD_MIME_TYPES.svg]
  return [
    UPLOAD_MIME_TYPES.png,
    UPLOAD_MIME_TYPES.jpeg,
    UPLOAD_MIME_TYPES.webp,
    UPLOAD_MIME_TYPES.avif,
    ...(scope === 'reviews' ? [] : [UPLOAD_MIME_TYPES.svg]),
  ]
}

export function acceptsMediaFile(file: UploadFileLike, kind: MediaKind, scope?: MediaScope): boolean {
  return acceptedUploadMimes(kind, scope).includes(mediaMimeForFile(file))
}
