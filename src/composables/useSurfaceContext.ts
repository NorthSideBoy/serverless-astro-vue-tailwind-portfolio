import { inject, provide, type InjectionKey } from 'vue'

export type SurfaceMode = 'public' | 'preview'

/**
 * Capabilities a rendered surface may use. Public islands enable every
 * capability; the isolated CMS preview disables the ones that would leave the
 * preview (Firebase Auth, reveal animations) unless it opts back in.
 */
export interface SurfaceCapabilities {
  /** Firebase Auth and Google sign-in may start. */
  auth: boolean
  /** Reveal observers and entrance animations may run. */
  reveal: boolean
}

export interface SurfaceContext {
  mode: SurfaceMode
  capabilities: SurfaceCapabilities
}

const PUBLIC_CAPABILITIES: SurfaceCapabilities = {
  auth: true,
  reveal: true,
}

const PREVIEW_CAPABILITIES: SurfaceCapabilities = {
  auth: false,
  reveal: false,
}

const surfaceKey: InjectionKey<SurfaceContext> = Symbol('surfaceContext')

const publicSurface: SurfaceContext = {
  mode: 'public',
  capabilities: PUBLIC_CAPABILITIES,
}

/**
 * Provide the surface contract for a Vue root. Public islands call this with
 * no mode; only the admin preview adapter passes `mode: 'preview'`. Missing
 * capabilities fall back to the safest defaults for the selected mode.
 */
export function provideSurfaceContext(
  context: { mode?: SurfaceMode; capabilities?: Partial<SurfaceCapabilities> } = {},
): void {
  const mode = context.mode ?? 'public'
  const defaults = mode === 'preview' ? PREVIEW_CAPABILITIES : PUBLIC_CAPABILITIES
  provide(surfaceKey, {
    mode,
    capabilities: { ...defaults, ...context.capabilities },
  })
}

/** Returns the public surface when no ancestor provided a context. */
export function useSurfaceContext(): SurfaceContext {
  return inject(surfaceKey, publicSurface)
}
