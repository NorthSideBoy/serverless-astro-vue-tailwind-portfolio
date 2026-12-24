/** Default role before the AI chapter migration, kept for legacy reads. */
export const legacyDefaultRole = 'BACKEND-LEANING FULL STACK DEVELOPER'
export const previousAiRole = 'FULL STACK DEVELOPER · BACKEND & AI-ASSISTED DEVELOPMENT'

export const localizedRole = {
  es: 'BACKEND-LEANING FULL STACK DEVELOPER · Impulsado por IA',
  en: 'BACKEND-LEANING FULL STACK DEVELOPER · AI-Powered',
} as const

export function normalizeIdentityRole(role: unknown): unknown {
  if (typeof role !== 'string') return role
  const value = role.trim()
  if (value === legacyDefaultRole || value === previousAiRole) return { ...localizedRole }
  return { es: value, en: value }
}

/** Build a short monogram from a name, including camelCase brand names. */
export function monogramFromName(name: string, maxLetters = 3): string {
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return '?'
  const letters = words.map((word) => Array.from(word)[0] ?? '')
  if (letters.length === 1) {
    const word = words[0]!
    return Array.from(word).slice(0, maxLetters).join('').toLocaleUpperCase()
  }
  return letters.slice(0, maxLetters).join('').toLocaleUpperCase()
}
