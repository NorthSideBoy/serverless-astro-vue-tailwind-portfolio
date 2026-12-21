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
