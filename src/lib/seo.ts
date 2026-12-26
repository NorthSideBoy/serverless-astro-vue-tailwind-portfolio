import { articleReadTime, articleSeoValues } from '@/data/articleUtils'
import { projectAnchor, reviewAnchor } from '@/data/anchors'
import type { Locale, SiteContent } from '@/data/content'
import { articlePath, blogPath, homePath, projectsPath, reviewsPath } from '@/data/paths'
import type { Project } from '@/data/projects'
import { reviewRatingSummary } from '@/data/reviews'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { Testimonial } from '@/data/testimonials'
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

function siteGraphNodes(
  site: URL,
  locale: Locale,
  settings: SiteSettings,
  knowsAbout?: string[],
): JsonLd[] {
  return [websiteNode(site, locale, settings), personNode(site, locale, settings, knowsAbout)]
}

function graphDocument(nodes: JsonLd[]): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@graph': nodes,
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

  return graphDocument([
    ...siteGraphNodes(site, locale, settings, knowsAbout),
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
  ])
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

  return graphDocument([
    ...siteGraphNodes(site, locale, settings),
    collectionPage(site, locale, blogPath(locale), title, description, items),
  ])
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

  return graphDocument([
    ...siteGraphNodes(site, locale, settings),
    collectionPage(site, locale, projectsPath(locale), title, description, items),
  ])
}

function reviewDate(value: string): string | null {
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return null
  return new Date(parsed).toISOString().slice(0, 10)
}

/**
 * Structured review data for the public review index. The page is the only
 * surface that renders every approved review, so its `Review` nodes and
 * `AggregateRating` describe exactly the content visible on that page. Self-
 * hosted reviews about the site owner are not eligible for Google star
 * snippets; the graph is still an accurate description of the visible reviews.
 */
export function buildReviewsGraph({
  site,
  locale,
  settings,
  reviews,
  title,
  description,
}: {
  site: URL
  locale: Locale
  settings: SiteSettings
  reviews: readonly Testimonial[]
  title: string
  description: string
}): JsonLd {
  const reviewsUrl = absoluteUrl(reviewsPath(locale), site)
  const summary = reviewRatingSummary(reviews)
  const reviewNodes = reviews.map((review) => {
    const reviewUrl = `${reviewsUrl}#${reviewAnchor(review.anchorId)}`
    const published = reviewDate(review.createdAt)
    return {
      '@type': 'Review',
      '@id': reviewUrl,
      url: reviewUrl,
      itemReviewed: {
        '@type': 'Person',
        '@id': personId(site),
        name: settings.identity.personName,
        url: absoluteUrl(homePath(locale), site),
      },
      author: {
        '@type': 'Person',
        name: review.author.name,
      },
      reviewBody: review.quote,
      inLanguage: review.locale,
      ...(published ? { datePublished: published } : {}),
      reviewRating: {
        '@type': 'Rating',
        ratingValue: review.rating,
        bestRating: 5,
        worstRating: 1,
      },
    }
  })
  const person = {
    ...personNode(site, locale, settings),
    ...(reviewNodes.length ? { review: reviewNodes.map((node) => ({ '@id': node['@id'] })) } : {}),
    ...(summary
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            '@id': `${reviewsUrl}#aggregate-rating`,
            ratingValue: summary.average,
            ratingCount: summary.count,
            reviewCount: summary.count,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
  }
  const items = reviews.map((review) => ({
    url: `${reviewsUrl}#${reviewAnchor(review.anchorId)}`,
    name: review.author.name,
  }))

  return graphDocument([
    websiteNode(site, locale, settings),
    person,
    collectionPage(site, locale, reviewsPath(locale), title, description, items),
    ...reviewNodes,
  ])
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
  const { title: headline, description } = articleSeoValues(article, translation, locale)
  return graphDocument([
    ...siteGraphNodes(site, locale, settings),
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
  ])
}
