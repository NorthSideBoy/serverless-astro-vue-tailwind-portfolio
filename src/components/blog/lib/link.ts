import { isExternalHref } from '@/lib/linkTarget'

export function isExternalArticleLink(href: string): boolean {
  if (href.startsWith('#') || href.startsWith('mailto:')) return false
  if (href.startsWith('/') && !href.startsWith('//')) return false
  return isExternalHref(href)
}
