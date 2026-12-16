import { articleReadTime } from '@/data/articleUtils'
import { projectAnchor } from '@/data/anchors'
import type { Locale, SiteContent } from '@/data/content'
import { articlePath, blogPath, homePath, projectsPath } from '@/data/paths'
import type { Project } from '@/data/projects'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type {
  Article,
  ArticleLang,
  ArticleTranslation,
} from '@/data/schemas/article'

export type JsonLd = Record<string, unknown>

type LocalizedArticleTranslation = ArticleTranslation & { lang: ArticleLang }

export function absoluteUrl(path: string, site: URL): string {
  return new URL(path, site).href
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

export function ogLocale(locale: Locale): string {
  return locale === 'es' ? 'es_VE' : 'en_US'
}

/**
 * Open Graph consumers are inconsistent with SVG/WebP/AVIF covers. Use the
 * default PNG when the editorial cover is not a broadly supported raster.
 */
export function isSocialRaster(src: string): boolean {
  return /\.(png|jpe?g)(?:[?#].*)?$/i.test(src)
}

const personId = (site: URL) => absoluteUrl('/#person', site)
const websiteId = (site: URL) => absoluteUrl('/#website', site)

function websiteNode(site: URL, locale: Locale, settings: SiteSettings): JsonLd {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: absoluteUrl(homePath(locale), site),
    name: settings.identity.alternateName,
    alternateName: settings.identity.personName,
    description: settings.seo.description[locale],
    inLanguage: locale,
    publisher: { '@id': personId(site) },
  }
}

function personNode(
  site: URL,
  locale: Locale,
  settings: SiteSettings,
  knowsAbout?: string[],
): JsonLd {
  return {
    '@type': 'Person',
    '@id': personId(site),
    name: settings.identity.personName,
    alternateName: settings.identity.alternateName,
    jobTitle: settings.identity.jobTitle,
    url: absoluteUrl(homePath(locale), site),
    email: settings.contact.email,
    address: {
      '@type': 'PostalAddress',
      addressLocality: settings.location.locality,
      addressCountry: settings.location.country,
    },
    sameAs: settings.contact.socials.map((social) => social.href),
    ...(knowsAbout?.length ? { knowsAbout } : {}),
  }
}

function blogNode(
  site: URL,
  locale: Locale,
  title: string,
  description: string,
): JsonLd {
  const url = absoluteUrl(blogPath(locale), site)

  return {
    '@type': 'Blog',
    '@id': `${url}#blog`,
    url,
    name: title,
    description,
    inLanguage: locale,
    publisher: { '@id': personId(site) },
    isPartOf: { '@id': websiteId(site) },
  }
}

interface CollectionItem {
  url: string
  name: string
}

function collectionPage(
  site: URL,
  locale: Locale,
  path: string,
  title: string,
  description: string,
  items: CollectionItem[],
): JsonLd {
  const url = absoluteUrl(path, site)

  return {
    '@type': 'CollectionPage',
    '@id': `${url}#page`,
    url,
    name: title,
    description,
    isPartOf: { '@id': websiteId(site) },
    inLanguage: locale,
    mainEntity: {
      '@type': 'ItemList',
      '@id': `${url}#items`,
      numberOfItems: items.length,
      itemListElement: items.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: item.url,
        name: item.name,
      })),
    },
  }
}

export function buildHomeGraph({
  site,
  locale,
  settings,
  knowsAbout,
}: {
  site: URL
  locale: Locale
  settings: SiteSettings
  knowsAbout?: string[]
}): JsonLd {
  const homeUrl = absoluteUrl(homePath(locale), site)

  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site, locale, settings),
      personNode(site, locale, settings, knowsAbout),
      {
        '@type': 'ProfilePage',
        '@id': `${homeUrl}#profile`,
        url: homeUrl,
        name: settings.seo.title[locale],
        description: settings.seo.description[locale],
        isPartOf: { '@id': websiteId(site) },
        mainEntity: { '@id': personId(site) },
        inLanguage: locale,
      },
    ],
  }
}

/** `articles` must already be scoped to `locale` with `articlesForLocale`. */
export function buildBlogGraph({
  site,
  locale,
  settings,
  articles,
  title,
  description,
}: {
  site: URL
  locale: Locale
  settings: SiteSettings
  articles: readonly Article[]
  title: string
  description: string
}): JsonLd {
  const items = articles.map((article) => {
    const translation = article.translations[locale]
    if (!translation) {
      throw new Error(`Article ${article.slug} has no ${locale} translation`)
    }

    return {
      url: absoluteUrl(articlePath(locale, article.slug), site),
      name: translation.title,
    }
  })

  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site, locale, settings),
      personNode(site, locale, settings),
      collectionPage(site, locale, blogPath(locale), title, description, items),
    ],
  }
}

export function buildProjectsGraph({
  site,
  locale,
  settings,
  projects,
  title,
  description,
}: {
  site: URL
  locale: Locale
  settings: SiteSettings
  projects: readonly Project[]
  title: string
  description: string
}): JsonLd {
  const projectsUrl = absoluteUrl(projectsPath(locale), site)
  const items = projects.map((project) => ({
    url: `${projectsUrl}#${projectAnchor(project.id)}`,
    name: project.title[locale],
  }))

  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site, locale, settings),
      personNode(site, locale, settings),
      collectionPage(site, locale, projectsPath(locale), title, description, items),
    ],
  }
}

export function buildBreadcrumbList({
  site,
  locale,
  copy,
  articleTitle,
  blogTitle,
  articleUrl,
}: {
  site: URL
  locale: Locale
  copy: SiteContent
  articleTitle: string
  blogTitle: string
  articleUrl: string
}): JsonLd {
  const blogUrl = absoluteUrl(blogPath(locale), site)

  return {
    '@type': 'BreadcrumbList',
    '@id': `${articleUrl}#breadcrumb`,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: copy.nav.homeBreadcrumb,
        item: absoluteUrl(homePath(locale), site),
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: blogTitle,
        item: blogUrl,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: articleTitle,
        item: articleUrl,
      },
    ],
  }
}

export function buildArticleGraph({
  site,
  locale,
  copy,
  settings,
  article,
  translation,
  blogTitle,
  blogDescription,
}: {
  site: URL
  locale: Locale
  copy: SiteContent
  settings: SiteSettings
  article: Article
  translation: LocalizedArticleTranslation
  blogTitle: string
  blogDescription: string
}): JsonLd {
  const articleUrl = absoluteUrl(articlePath(locale, article.slug), site)
  const blogUrl = absoluteUrl(blogPath(locale), site)
  const coverUrl = isSocialRaster(article.cover.src)
    ? absoluteUrl(article.cover.src, site)
    : absoluteUrl('/og-default.png', site)
  const headline = article.seo?.title?.[locale]?.trim() || translation.title
  const description = article.seo?.description?.[locale]?.trim() || translation.excerpt
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteNode(site, locale, settings),
      personNode(site, locale, settings),
      blogNode(site, locale, blogTitle, blogDescription),
      {
        '@type': 'BlogPosting',
        '@id': `${articleUrl}#article`,
        url: articleUrl,
        mainEntityOfPage: { '@type': 'WebPage', '@id': articleUrl },
        headline,
        description,
        image: [coverUrl],
        datePublished: article.publishedAt,
        dateModified: article.contentUpdatedAt,
        author: { '@id': personId(site) },
        publisher: { '@id': personId(site) },
        isPartOf: { '@id': `${blogUrl}#blog` },
        inLanguage: locale,
        articleSection: translation.category,
        timeRequired: `PT${articleReadTime(translation)}M`,
      },
      buildBreadcrumbList({
        site,
        locale,
        copy,
        articleTitle: translation.title,
        blogTitle,
        articleUrl,
      }),
    ],
  }
}
