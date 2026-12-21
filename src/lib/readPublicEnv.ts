/**
 * Public browser environment values exposed by Astro/Vite. This module is a
 * leaf helper so Firebase config and EmailJS share one reader.
 */
export function readPublicEnv(): Record<string, string | undefined> {
  return import.meta.env as unknown as Record<string, string | undefined>
}
