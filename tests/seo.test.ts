import { describe, expect, it } from 'vitest'
import { articlesForLocale } from '../src/data/articleUtils'
import { content } from '../src/data/content'
import { loadFixtureContent } from '../src/lib/server/fixtures'
import {
  buildArticleGraph,
  buildBlogGraph,
  buildHomeGraph,
  buildProjectsGraph,
  buildReviewsGraph,
  isSocialRaster,
  serializeJsonLd,
} from '../src/lib/seo'
import { buildSitemapXml, sitemapEntries } from '../src/lib/sitemap'

const site = new URL('https://fixture.example.test')
const fixture = loadFixtureContent()
const bilingual = fixture.articles.find((article) => article.slug === 'fixture-article')!
const spanishOnly = {
  ...bilingual,
  slug: 'solo-es',
  translations: { es: bilingual.translations.es! },
}
const englishOnly = {
  ...bilingual,
  slug: 'solo-en',
  translations: { en: bilingual.translations.en! },
}

function graphNodes(graph: Record<string, unknown>): Record<string, unknown>[] {
  return graph['@graph'] as Record<string, unknown>[]
}

function typeOf(node: Record<string, unknown>): string {
  return String(node['@type'])
}

describe('locale-specific article routes', () => {
  it('only returns articles with a translation for the requested locale', () => {
    expect(articlesForLocale([spanishOnly, englishOnly, bilingual], 'es'))
      .toHaveLength(2)
    expect(articlesForLocale([spanishOnly, englishOnly, bilingual], 'en'))
      .toHaveLength(2)
    expect(articlesForLocale([spanishOnly], 'en')).toHaveLength(0)
  })
})

describe('JSON-LD builders', () => {
  it('serializes safely inside a script tag', () => {
    const serialized = serializeJsonLd({ value: '</script><script>alert(1)</script>' })
    expect(serialized).not.toContain('</script>')
    expect(serialized).toContain('\\u003c')
  })

  it('builds the home profile graph', () => {
    const graph = buildHomeGraph({
      site,
      locale: 'es',
      settings: fixture.settings,
      knowsAbout: ['TypeScript'],
    })
    const nodes = graphNodes(graph)
    expect(nodes.map(typeOf)).toEqual(
      expect.arrayContaining(['WebSite', 'Person', 'ProfilePage']),
    )
    const person = nodes.find((node) => typeOf(node) === 'Person')!
    expect(person['@id']).toBe('https://fixture.example.test/#person')
    expect(person.knowsAbout).toEqual(['TypeScript'])
  })

  it('builds article, blog and projects graphs', () => {
    const translation = { ...bilingual.translations.es!, lang: 'es' as const }
    const articleGraph = buildArticleGraph({
      site,
      locale: 'es',
      copy: content.es,
      settings: fixture.settings,
      article: bilingual,
      translation,
      blogTitle: 'Blog',
      blogDescription: 'Fixture blog',
    })
    const articleNodes = graphNodes(articleGraph)
    const posting = articleNodes.find((node) => typeOf(node) === 'BlogPosting')!
    expect(posting.headline).toBe('Artículo de prueba')
    expect(posting.inLanguage).toBe('es')
    expect(posting.image).toEqual([
      'https://fixture.example.test/images/fixture/cover.png',
    ])
    expect(posting.dateModified).toBe('2024-01-02')
    expect(posting.author).toEqual({ '@id': 'https://fixture.example.test/#person' })
    expect(articleNodes.map(typeOf)).toContain('BreadcrumbList')

    expect(isSocialRaster('cover.png')).toBe(true)
    expect(isSocialRaster('cover.jpeg')).toBe(true)
    expect(isSocialRaster('cover.svg')).toBe(false)
    expect(isSocialRaster('cover.webp')).toBe(false)

    const svgArticle = {
      ...bilingual,
      cover: { ...bilingual.cover, src: '/images/fixture/cover.svg' },
    }
    const svgGraph = buildArticleGraph({
      site,
      locale: 'es',
      copy: content.es,
      settings: fixture.settings,
      article: svgArticle,
      translation,
      blogTitle: 'Blog',
      blogDescription: 'Fixture blog',
    })
    const svgPosting = graphNodes(svgGraph).find(
      (node) => typeOf(node) === 'BlogPosting',
    )!
    expect(svgPosting.image).toEqual([
      'https://fixture.example.test/og-default.png',
    ])

    const blogGraph = buildBlogGraph({
      site,
      locale: 'es',
      settings: fixture.settings,
      articles: [bilingual],
      title: 'Blog',
      description: 'Fixture blog',
    })
    const blogPage = graphNodes(blogGraph).find(
      (node) => typeOf(node) === 'CollectionPage',
    )!
    expect(blogPage.mainEntity).toMatchObject({
      '@type': 'ItemList',
      numberOfItems: 1,
    })

    expect(() =>
      buildBlogGraph({
        site,
        locale: 'es',
        settings: fixture.settings,
        articles: [englishOnly],
        title: 'Blog',
        description: 'Fixture blog',
      }),
    ).toThrow('has no es translation')

    const projectsGraph = buildProjectsGraph({
      site,
      locale: 'es',
      settings: fixture.settings,
      projects: fixture.projects,
      title: 'Proyectos',
      description: 'Fixture projects',
    })
    const projectsPage = graphNodes(projectsGraph).find(
      (node) => typeOf(node) === 'CollectionPage',
    )!
    expect(projectsPage.mainEntity).toMatchObject({
      '@type': 'ItemList',
      numberOfItems: 2,
    })
  })

  it('builds review and aggregate rating markup from visible approved reviews', () => {
    const graph = buildReviewsGraph({
      site,
      locale: 'es',
      settings: fixture.settings,
      reviews: fixture.reviews,
      title: 'Reseñas',
      description: 'Fixture reviews',
    })
    const nodes = graphNodes(graph)
    expect(nodes.map(typeOf)).toEqual(
      expect.arrayContaining(['WebSite', 'Person', 'CollectionPage', 'Review']),
    )
    const person = nodes.find((node) => typeOf(node) === 'Person')!
    expect(person.aggregateRating).toMatchObject({
      '@type': 'AggregateRating',
      ratingValue: 5,
      ratingCount: 1,
      reviewCount: 1,
      bestRating: 5,
      worstRating: 1,
    })
    expect(person.review).toEqual([
      { '@id': 'https://fixture.example.test/resenas/#review-andrea-rivas' },
    ])
    const review = nodes.find((node) => typeOf(node) === 'Review')!
    expect(review).toMatchObject({
      '@id': 'https://fixture.example.test/resenas/#review-andrea-rivas',
      itemReviewed: { '@type': 'Person', '@id': 'https://fixture.example.test/#person' },
      author: { '@type': 'Person', name: 'Andrea Rivas' },
      reviewRating: { '@type': 'Rating', ratingValue: 5, bestRating: 5, worstRating: 1 },
      datePublished: '2024-01-01',
      inLanguage: 'es',
    })
    const page = nodes.find((node) => typeOf(node) === 'CollectionPage')!
    expect(page.mainEntity).toMatchObject({ '@type': 'ItemList', numberOfItems: 1 })
  })
})

describe('sitemap', () => {
  it('includes lastmod, hreflang and only indexable routes', () => {
    const xml = buildSitemapXml(
      sitemapEntries({
        site,
        articles: [bilingual, spanishOnly, englishOnly],
      }),
    )

    expect(xml).toContain('https://fixture.example.test/blog/fixture-article/')
    expect(xml).toContain('https://fixture.example.test/en/blog/fixture-article/')
    expect(xml).toContain('<lastmod>2024-01-02</lastmod>')
    expect(xml).toContain('hreflang="es"')
    expect(xml).toContain('hreflang="en"')
    expect(xml).toContain('hreflang="x-default"')
    expect(xml).toContain('https://fixture.example.test/proyectos/')
    expect(xml).toContain('https://fixture.example.test/en/projects/')
    expect(xml).not.toContain('https://fixture.example.test/projects/')
    expect(xml).not.toContain('/resenas/')
    expect(xml).not.toContain('/reviews/')
    expect(xml).not.toContain('/404')

    const spanishOnlyEntry = xml.match(
      /<url><loc>https:\/\/fixture\.example\.test\/blog\/solo-es\/<\/loc>.*?<\/url>/,
    )?.[0]
    expect(spanishOnlyEntry).toBeDefined()
    expect(spanishOnlyEntry).not.toContain('xhtml:link')

    const englishOnlyEntry = xml.match(
      /<url><loc>https:\/\/fixture\.example\.test\/en\/blog\/solo-en\/<\/loc>.*?<\/url>/,
    )?.[0]
    expect(englishOnlyEntry).toBeDefined()
    expect(englishOnlyEntry).not.toContain('xhtml:link')

    const withReviews = buildSitemapXml(
      sitemapEntries({
        site,
        articles: [],
        reviews: fixture.reviews,
      }),
    )
    expect(withReviews).toContain('https://fixture.example.test/resenas/')
    expect(withReviews).toContain('https://fixture.example.test/en/reviews/')
    expect(withReviews).toContain('<lastmod>2024-01-01</lastmod>')
    expect(withReviews).toContain('hreflang="x-default"')
  })
})
