import type { Technology } from '@/data/schemas/technology'
import { resolveTechnologyIcon, verifyCustomIconUrl } from './techIcons'

export type HomeStackTechnology = Technology & {
  resolvedIconPath: string | null
}

/**
 * Resolve build-time technology icons once for the home stack section.
 * Custom R2 icons fall back to the generic icon when they are unavailable.
 */
export async function resolveHomeStackTechnologies(
  technologies: readonly Technology[],
): Promise<HomeStackTechnology[]> {
  return Promise.all(technologies.map(async (technology) => {
    const generic = technology.icon === 'lucide:terminal' || technology.icon === 'lucide:layers'
    const match = technology.customIcon || generic ? null : resolveTechnologyIcon(technology.icon)

    if (technology.stackGroupId && technology.icon && !technology.customIcon && !generic) {
      if (!match) {
        console.warn(
          `[tech-icons] No Simple Icons match for "${technology.name}" (${technology.icon})`,
        )
      } else if (match.score > 1) {
        console.info(
          `[tech-icons] "${technology.name}" (${technology.icon}) resolved to ${match.slug}`,
        )
      }
    }

    let customIcon = technology.customIcon
    if (customIcon && process.env.CONTENT_SOURCE !== 'fixture') {
      const available = await verifyCustomIconUrl(customIcon)
      if (!available) {
        console.warn(
          `[tech-icons] custom icon unavailable for "${technology.name}": ${customIcon}`,
        )
        customIcon = undefined
      }
    }

    return {
      ...technology,
      customIcon,
      resolvedIconPath: customIcon ? null : match?.path ?? null,
    }
  }))
}
