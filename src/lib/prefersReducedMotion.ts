import { matchesMedia } from './browserMedia'

/** Guarded browser media-query check shared by Vue and script surfaces. */
export function prefersReducedMotion(): boolean {
  return matchesMedia('(prefers-reduced-motion: reduce)')
}
