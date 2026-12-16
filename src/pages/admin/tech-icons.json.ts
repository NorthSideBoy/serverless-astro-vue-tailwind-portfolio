import * as simpleIcons from 'simple-icons'

type IconData = { slug: string; title: string; path: string }

function isIconData(value: unknown): value is IconData {
  return (
    typeof value === 'object'
    && value !== null
    && 'slug' in value
    && typeof value.slug === 'string'
    && 'title' in value
    && typeof value.title === 'string'
    && 'path' in value
    && typeof value.path === 'string'
  )
}

/**
 * Build-time catalog for the isolated admin preview. Public pages never link
 * this endpoint; it keeps the full Simple Icons dataset out of the JS bundles.
 */
export function GET() {
  const icons = Object.values(simpleIcons)
    .filter(isIconData)
    .map(({ slug, title, path }) => ({ slug, title, path }))
  return new Response(JSON.stringify(icons), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
