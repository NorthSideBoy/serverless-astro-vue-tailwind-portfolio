/** True for links that leave the site and should open in a new tab. */
export function isExternalHref(href: string): boolean {
  return href.startsWith('https://') || href.startsWith('http://')
}
