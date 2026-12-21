import * as simpleIcons from 'simple-icons'

import { isTechnologyIconData } from '@/data/techIconMatch'

/**
 * Build-time catalog for the isolated admin preview. Public pages never link
 * this endpoint; it keeps the full Simple Icons dataset out of the JS bundles.
 */
export function GET() {
  const icons = Object.values(simpleIcons)
    .filter(isTechnologyIconData)
    .map(({ slug, title, path }) => ({ slug, title, path }))
  return new Response(JSON.stringify(icons), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
