export type FieldRequirement = 'required' | 'optional' | 'conditional'
export type LocalizedLanguageRule = 'both' | 'one'

export interface FieldRequirementInput {
  required?: boolean
  optional?: boolean
  requirement?: FieldRequirement
}

/**
 * Resolve the badge a field shows. An explicit requirement wins so editors can
 * describe conditional fields without pretending they are always required.
 */
export function resolveFieldRequirement(input: FieldRequirementInput): FieldRequirement | null {
  if (input.requirement) return input.requirement
  if (input.required) return 'required'
  if (input.optional) return 'optional'
  return null
}

export function requirementLabel(requirement: FieldRequirement): string {
  switch (requirement) {
    case 'required':
      return 'Requerido'
    case 'optional':
      return 'Opcional'
    case 'conditional':
      return 'Condicional'
  }
}

export function localizedRequirementDetail(languages: LocalizedLanguageRule): string {
  return languages === 'one' ? 'al menos un idioma' : 'ambos idiomas'
}

export function optionalLocalizedDetail(languages: LocalizedLanguageRule): string {
  return languages === 'one' ? 'si lo añades, al menos un idioma' : 'si lo añades, ambos idiomas'
}

/**
 * Build the next localized value from one input event.
 *
 * A one-language field must delete the empty locale instead of storing `''`:
 * the schema treats a present empty string as invalid even though the other
 * locale is enough. Two-language fields keep the empty string so the missing
 * translation is visible and reported next to the field.
 */
export function setLocalizedValue(
  value: { es?: string; en?: string },
  lang: 'es' | 'en',
  nextValue: string,
  languages: LocalizedLanguageRule = 'both',
): { es?: string; en?: string } {
  const next: { es?: string; en?: string } = { ...value, [lang]: nextValue }
  if (languages === 'one') {
    for (const key of ['es', 'en'] as const) {
      if (!next[key]) delete next[key]
    }
  }
  return next
}
