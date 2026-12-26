import type { StackTechnology, Technology } from '@/data/schemas/technology'
import type { Project } from '@/data/projects'
import { resolveTechnologyIcon, verifyCustomIconUrl } from './techIcons'

export type HomeStackTechnology = StackTechnology

export function projectTechnologies(projects: readonly Project[], catalog: readonly StackTechnology[]) {
  const ids = new Set(projects.flatMap(project => project.tech.map(ref => ref.id)))
  return catalog.filter(item => ids.has(item.id))
    .map(({ id, name, href, icon, customIcon, resolvedIconPath, hoverColor }) =>
      ({ id, name, href, icon, customIcon, resolvedIconPath, hoverColor }))
}

/**
 * Resolve marks on the server for Stack and inline technology references.
 * Custom R2 icons fall back to the generic icon when they are unavailable.
 */
export async function resolveHomeStackTechnologies(
  technologies: readonly Technology[],
): Promise<HomeStackTechnology[]> {
  return Promise.all(technologies.map(async (technology) => {
    const generic = technology.icon?.startsWith('lucide:')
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
