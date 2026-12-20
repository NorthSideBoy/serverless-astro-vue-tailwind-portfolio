import { describe, expect, it } from 'vitest'
import { createSSRApp, defineComponent, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { provideSurfaceContext, useSurfaceContext } from '../src/composables/useSurfaceContext'
import { withIslandContext } from '../src/lib/withIslandContext'

function readSurface() {
  return defineComponent({
    setup() {
      return () => {
        const surface = useSurfaceContext()
        return h('span', {
          'data-mode': surface.mode,
          'data-auth': String(surface.capabilities.auth),
          'data-reveal': String(surface.capabilities.reveal),
        })
      }
    },
  })
}

describe('surface context', () => {
  it('defaults to the public surface with every capability enabled', async () => {
    const html = await renderToString(createSSRApp(readSurface()))
    expect(html).toContain('<span data-mode="public" data-auth="true" data-reveal="true"></span>')
  })

  it('disables auth and reveal by default inside the preview surface', async () => {
    const Provider = defineComponent({
      setup() {
        provideSurfaceContext({ mode: 'preview' })
        return () => h(readSurface())
      },
    })
    const html = await renderToString(createSSRApp(Provider))
    expect(html).toContain('<span data-mode="preview" data-auth="false" data-reveal="false"></span>')
  })

  it('lets a surface opt back into a specific capability', async () => {
    const Provider = defineComponent({
      setup() {
        provideSurfaceContext({ mode: 'preview', capabilities: { reveal: true } })
        return () => h(readSurface())
      },
    })
    const html = await renderToString(createSSRApp(Provider))
    expect(html).toContain('<span data-mode="preview" data-auth="false" data-reveal="true"></span>')
  })

  it('provides the public surface through the island context wrapper', async () => {
    const Island = withIslandContext(readSurface())
    const html = await renderToString(createSSRApp(Island, { locale: 'es' }))
    expect(html).toContain('<span data-mode="public" data-auth="true" data-reveal="true"></span>')
  })
})
