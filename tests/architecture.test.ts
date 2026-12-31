import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadFixtureContent } from '../src/lib/server/fixtures'
import { sitemapEntries } from '../src/lib/sitemap'

const here = path.dirname(fileURLToPath(import.meta.url))
const srcDir = path.resolve(here, '../src')
const componentsDir = path.join(srcDir, 'components')
const islandsDir = path.join(componentsDir, 'islands')

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function importsOf(file: string): string[] {
  const source = fs.readFileSync(file, 'utf8')
  return [...source.matchAll(/\b(?:from\s+|import\s+)(['"])([^'"]+)\1/g)].map((match) => match[2])
}

function dynamicImportsOf(file: string): string[] {
  const source = fs.readFileSync(file, 'utf8')
  return [...source.matchAll(/\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g)].map((match) => match[2])
}

function allImportsOf(file: string): string[] {
  return [...importsOf(file), ...dynamicImportsOf(file)]
}

function resolveImport(file: string, specifier: string): string | null {
  if (!specifier.startsWith('@/') && !specifier.startsWith('.')) return null
  const base = specifier.startsWith('@/')
    ? path.join(srcDir, specifier.slice(2))
    : path.resolve(path.dirname(file), specifier)
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.astro`,
    `${base}.vue`,
    path.join(base, 'index.ts'),
  ]
  return candidates.find((candidate) => {
    try {
      return fs.statSync(candidate).isFile()
    } catch {
      return false
    }
  }) ?? null
}

function isInside(parent: string, child: string) {
  const relative = path.relative(parent, child)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
}

// Public surfaces that print managed content or enhance its markup. The
// private /admin/ application is the explicit R-AUTH-05 exception.
const publicFeatures = ['home', 'projects', 'blog', 'chrome', 'ui'] as const
const publicIslands = ['home', 'projects', 'blog', 'chrome', 'rich'] as const

function publicContentFiles(): string[] {
  return [
    ...publicFeatures.flatMap((feature) => walk(path.join(componentsDir, feature))),
    ...publicIslands.flatMap((feature) => walk(path.join(islandsDir, feature))),
    ...walk(path.join(srcDir, 'scripts')),
  ]
}

function isAdminFile(file: string): boolean {
  return (
    isInside(path.join(srcDir, 'pages/admin'), file) ||
    isInside(path.join(componentsDir, 'admin'), file) ||
    isInside(path.join(islandsDir, 'admin'), file)
  )
}

describe('component architecture', () => {
  const files = walk(srcDir).filter((file) => /\.(astro|vue|ts)$/.test(file))

  it('keeps every Astro to Vue import behind the islands boundary', () => {
    const violations: string[] = []
    for (const file of files.filter((entry) => entry.endsWith('.astro'))) {
      for (const specifier of allImportsOf(file)) {
        const target = resolveImport(file, specifier)
        if (target?.endsWith('.vue') && !isInside(islandsDir, target)) {
          violations.push(`${path.relative(srcDir, file)} -> ${specifier}`)
        }
      }
    }
    expect(violations, 'Astro may only import Vue components from components/islands/').toEqual([])
  })

  it('never imports an Astro component from Vue', () => {
    const violations: string[] = []
    for (const file of files.filter((entry) => entry.endsWith('.vue'))) {
      for (const specifier of allImportsOf(file)) {
        const target = resolveImport(file, specifier)
        if (target?.endsWith('.astro')) {
          violations.push(`${path.relative(srcDir, file)} -> ${specifier}`)
        }
      }
    }
    expect(violations, 'Vue components must not import Astro components').toEqual([])
  })

  it('keeps the components root free of loose component files', () => {
    const loose = fs.readdirSync(componentsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name !== 'README.md')
      .map((entry) => entry.name)
    expect(loose).toEqual([])
  })

  it('renders local home content in Astro and Firestore content through Vue', () => {
    const home = fs.readFileSync(path.join(componentsDir, 'home/astro/HomePage.astro'), 'utf8')
    for (const name of ['HeroSection', 'StatsSection', 'SkillsSection']) {
      expect(home).toContain(`./${name}.astro`)
      expect(home).not.toMatch(
        new RegExp(
          `<${name === 'HeroSection' ? 'Hero' : name === 'StatsSection' ? 'Stats' : 'Skills'}[^>]*client:`,
        ),
      )
    }
    expect(home).toContain('components/islands/home/ContactIsland.vue')
    expect(home).toMatch(/<Contact[^>]*client:visible/)
    expect(fs.existsSync(path.join(componentsDir, 'home/astro/ContactSection.astro'))).toBe(false)
    expect(fs.existsSync(path.join(componentsDir, 'home/vue/ContactSection.vue'))).toBe(true)
    for (const name of ['StackContent', 'ExperienceContent', 'EducationContent', 'CertificationsContent']) {
      expect(home).toContain(`components/islands/home/${name}.vue`)
    }
    expect(home).toContain('components/islands/blog/BlogContent.vue')
    for (const name of ['StackSection', 'ExperienceSection', 'EducationSection', 'CertificationsSection']) {
      expect(fs.existsSync(path.join(componentsDir, `home/astro/${name}.astro`))).toBe(false)
    }
  })

  it('keeps Firestore articles and indexes server-rendered by Vue without hydration', () => {
    const pages = [
      ['blog/astro/BlogPage.astro', 'BlogIndexContent'],
      ['blog/astro/ArticlePage.astro', 'ArticleContent'],
    ] as const
    for (const [page, component] of pages) {
      const source = fs.readFileSync(path.join(componentsDir, page), 'utf8')
      expect(source).toContain(`components/islands/blog/${component}.vue`)
      expect(source).not.toMatch(new RegExp(`<${component === 'ArticleContent' ? 'ArticleView' : 'BlogBody'}[^>]*client:`))
    }
    const projects = fs.readFileSync(path.join(componentsDir, 'projects/astro/ProjectsPage.astro'), 'utf8')
    expect(projects).toContain('components/islands/projects/ProjectsIndexIsland.vue')
    expect(projects).toMatch(/<ProjectsIndex[^>]*client:load/)
    const reviews = fs.readFileSync(path.join(componentsDir, 'home/vue/TestimonialsSection.vue'), 'utf8')
    expect(reviews).toContain('v-for="(review, index) in visibleReviews"')
    expect(reviews).not.toContain(':hidden=')
    expect(reviews).not.toContain('showAll')
    expect(reviews).toContain('components/reviews/vue/ReviewCard.vue')
    const home = fs.readFileSync(path.join(componentsDir, 'home/astro/HomePage.astro'), 'utf8')
    expect(home).toContain('components/islands/home/TestimonialsContent.vue')
    expect(home).not.toMatch(/<Testimonials[^>]*client:/)
    const reviewsIndex = fs.readFileSync(
      path.join(componentsDir, 'reviews/astro/ReviewsPage.astro'),
      'utf8',
    )
    expect(reviewsIndex).toContain('components/islands/reviews/ReviewsIndexContent.vue')
    expect(reviewsIndex).not.toMatch(/<ReviewsIndex[^>]*client:/)
  })

  it('routes review access through islands and publishes only the review index', () => {
    const access = fs.readFileSync(
      path.join(componentsDir, 'reviews/astro/ReviewsAccessPage.astro'),
      'utf8',
    )
    const panel = fs.readFileSync(
      path.join(componentsDir, 'reviews/astro/ReviewPanelPage.astro'),
      'utf8',
    )
    const index = fs.readFileSync(
      path.join(componentsDir, 'reviews/astro/ReviewsPage.astro'),
      'utf8',
    )

    expect(access).toContain('components/islands/reviews/ReviewsAccessIsland.vue')
    expect(panel).toContain('components/islands/reviews/ReviewPanelIsland.vue')
    expect(access).toContain('indexable={false}')
    expect(panel).toContain('indexable={false}')
    expect(index).toContain('indexable={reviews.length > 0}')
    expect(fs.existsSync(path.join(srcDir, 'pages/resenas/escribir.astro'))).toBe(true)
    expect(fs.existsSync(path.join(srcDir, 'pages/en/reviews/write.astro'))).toBe(true)

    const entries = sitemapEntries({
      site: new URL('https://example.test'),
      articles: [],
    })
    expect(entries.some((entry) => entry.loc.includes('/resenas/'))).toBe(false)
    expect(entries.some((entry) => entry.loc.includes('/reviews/'))).toBe(false)

    const withReviews = sitemapEntries({
      site: new URL('https://example.test'),
      articles: [],
      reviews: loadFixtureContent().reviews,
    })
    expect(withReviews.some((entry) => entry.loc === 'https://example.test/resenas/')).toBe(true)
    expect(withReviews.some((entry) => entry.loc === 'https://example.test/en/reviews/')).toBe(true)
  })

  it('routes every publication order through the shared dialog', () => {
    const orderedEditors = [
      'ArticleEditor.vue',
      'ProjectEditor.vue',
      'ExperienceEditor.vue',
      'EducationEditor.vue',
      'CertificationEditor.vue',
      'TechnologyEditor.vue',
      'StackGroupEditor.vue',
    ]
    for (const relative of orderedEditors) {
      const source = fs.readFileSync(path.join(componentsDir, 'admin/vue/editors', relative), 'utf8')
      expect(source, `${relative} must not edit order outside the shared dialog`)
        .not.toContain('label="Orden"')
    }

    const shell = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminEditorShell.vue'), 'utf8')
    expect(shell).not.toContain('Orden de publicación')
    expect(shell).not.toContain('requestOrder')
    expect(shell).toContain('AdminLanguageSwitch')
    expect(shell).not.toContain('Los campos bilingües se editan')
    expect(shell).toContain(':locale="activeLocale"')
    const list = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminCollectionView.vue'), 'utf8')
    expect(list.match(/Cambiar orden/g)).toHaveLength(1)
    expect(list).not.toContain('@order=')
    const preview = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminPreviewPane.vue'), 'utf8')
    expect(preview).not.toContain('AdminLanguageSwitch')
    expect(preview).toContain('return props.locale')
    const reviews = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminReviewQueue.vue'), 'utf8')
    expect(reviews.match(/Ordenar aprobadas/g)).toHaveLength(1)
    expect(reviews).not.toContain('Cambiar orden')

    for (const relative of ['AdminCollectionView.vue', 'AdminReviewQueue.vue']) {
      const source = fs.readFileSync(path.join(componentsDir, 'admin/vue', relative), 'utf8')
      expect(source).toContain("defineAsyncComponent(() => import('./AdminOrderDialog.vue'))")
    }
  })

  it('keeps one save action in the editor header and shows progress while fields load', () => {
    const shell = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminEditorShell.vue'), 'utf8')
    const list = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminCollectionView.vue'), 'utf8')
    expect(shell.match(/@click="save"/g)).toHaveLength(1)
    expect(shell).toContain('loadingComponent: AdminLoading')
    expect(shell).toContain('<FwbButton class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving" :aria-busy="saving"')
    expect(shell).toContain('<Spinner v-if="saving" size="xs" tone="on-primary"')
    expect(list).toContain('loadingComponent: AdminLoading')
    expect(list).toContain('v-else-if="loading && selectedId"')
  })

  it('keeps creation, empty states and media progress free of duplicate actions and messages', () => {
    const shell = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminEditorShell.vue'), 'utf8')
    const list = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminCollectionView.vue'), 'utf8')
    const media = fs.readFileSync(path.join(componentsDir, 'admin/vue/fields/AdminMediaField.vue'), 'utf8')
    const links = fs.readFileSync(path.join(componentsDir, 'admin/vue/fields/AdminLinksEditor.vue'), 'utf8')
    const project = fs.readFileSync(path.join(componentsDir, 'admin/vue/editors/ProjectEditor.vue'), 'utf8')

    expect(shell.match(/@click="cancelCreation"/g)).toHaveLength(1)
    expect(shell).not.toContain('Cancelar creación')
    expect(list.match(/@click="emit\('create'\)"/g)).toHaveLength(1)
    expect(list).toContain('v-else-if="loadError"')
    expect(list).toContain('v-if="hasActiveFilters"')
    expect(media).not.toContain('Sube o elige un archivo.')
    expect(media.match(/<Spinner v-if="busy" size="xs" tone="on-primary"/g)).toHaveLength(1)
    expect(media).toContain('class="sr-only" role="status">Subiendo archivo…')
    expect(links).not.toContain('Con varios enlaces debe haber exactamente uno')
    expect(project).toContain('El orden define cómo aparecen los enlaces.')
  })

  it('separates project details into titled blocks with compact numeric periods', () => {
    const project = fs.readFileSync(path.join(componentsDir, 'admin/vue/editors/ProjectEditor.vue'), 'utf8')
    const block = fs.readFileSync(path.join(componentsDir, 'admin/vue/editors/AdminDetailBlock.vue'), 'utf8')
    const adminCssDir = path.join(srcDir, 'styles/admin')
    const css = [
      fs.readFileSync(path.join(srcDir, 'styles/admin.css'), 'utf8'),
      ...fs.readdirSync(adminCssDir).sort().map((file) => fs.readFileSync(path.join(adminCssDir, file), 'utf8')),
    ].join('\n')

    for (const title of ['Rol', 'Periodo', 'Plataformas', 'Repositorios', 'Metadato', 'Extracto de código']) {
      expect(project).toContain(`title="${title}"`)
    }
    expect(project).toContain('class="admin-detail-add"')
    expect(project).not.toContain('<div v-if="draft.role || periodActive" class="admin-pair">')
    expect(block).toContain('<section class="admin-detail-block" :aria-labelledby="titleId" data-detail-block>')
    expect(block).toContain('<h4 :id="titleId" class="admin-detail-block__title">')
    expect(block).toContain(':aria-label="removeLabel')
    expect(css).toContain('.admin-detail-block + .admin-detail-block { border-top: 1px solid var(--c-line); }')
    expect(css).toMatch(/\.admin-period-dates\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s)
  })

  it('only offers repository editing for public projects and keeps previews on shared public views', () => {
    const project = fs.readFileSync(path.join(componentsDir, 'admin/vue/editors/ProjectEditor.vue'), 'utf8')
    expect(project).toContain("const isPrivate = computed(() => draft.visibility === 'private')")
    expect(project).toContain('v-if="!isPrivate && !draft.repos"')
    expect(project).toContain('v-if="!isPrivate && draft.repos"')
    expect(project).toContain('data-private-repositories-notice')
    expect(project).toContain("removeOptional('repos')")

    const pane = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminPreviewPane.vue'), 'utf8')
    expect(pane).toContain('PreviewSurface')
    expect(pane).toContain('normalizePreviewRecords')
    expect(pane).not.toContain('AdminArticlePreview')
    expect(pane).not.toContain('<iframe')
    expect(pane).not.toContain('postMessage')
    expect(pane).toContain('@container')
    const surface = fs.readFileSync(path.join(componentsDir, 'admin/vue/preview/PreviewSurface.vue'), 'utf8')
    for (const view of ['ArticleView', 'ProjectTile', 'FeaturedProjectView', 'ReviewCard', 'ExperienceEntryView', 'EducationItemView', 'CertificationItemView', 'StackTileView', 'StackGroupView', 'SiteHeaderView', 'HeroSectionView']) {
      expect(surface).toContain(view)
    }
    expect(surface).not.toContain('SiteHeaderView :locale="locale" page="home" :path="homePath(locale)" :settings="model.settings" />\n    <main')
    expect(fs.existsSync(path.join(componentsDir, 'admin/vue/preview/AdminArticlePreview.vue'))).toBe(false)
    expect(fs.existsSync(path.join(componentsDir, 'admin/vue/preview/AdminProjectPreview.vue'))).toBe(false)
    expect(fs.existsSync(path.join(componentsDir, 'admin/vue/preview/PreviewDocumentApp.vue'))).toBe(false)
    expect(fs.existsSync(path.join(srcDir, 'pages/admin/preview/index.astro'))).toBe(false)
    const headers = fs.readFileSync(path.resolve(here, '../public/_headers'), 'utf8')
    expect(headers).toContain('X-Frame-Options: DENY')
    expect(headers).toContain("frame-ancestors 'none'")
    const previewModel = fs.readFileSync(path.join(componentsDir, 'admin/vue/preview/previewModel.ts'), 'utf8')
    expect(previewModel).toContain("from '@/data/publicContent'")
  })

  it('keeps preview behaviour behind the injected surface context', () => {
    const definition = path.join(srcDir, 'composables/useSurfaceContext.ts')
    expect(fs.existsSync(path.join(srcDir, 'composables/usePreviewContext.ts'))).toBe(false)

    const providers = files
      .filter((file) => file !== definition)
      .filter((file) => /provideSurfaceContext\s*\(/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.relative(srcDir, file).replaceAll('\\', '/'))
      .sort()
    expect(providers).toEqual([
      'components/admin/vue/preview/PreviewSurface.vue',
      'lib/withIslandContext.ts',
    ])

    const preview = fs.readFileSync(
      path.join(componentsDir, 'admin/vue/preview/PreviewSurface.vue'),
      'utf8',
    )
    expect(preview).toContain("provideSurfaceContext({ mode: 'preview' })")
    const islands = fs.readFileSync(path.join(srcDir, 'lib/withIslandContext.ts'), 'utf8')
    expect(islands).toContain("provideSurfaceContext({ mode: 'public' })")

    const session = fs.readFileSync(path.join(srcDir, 'composables/useGoogleSession.ts'), 'utf8')
    expect(session).toContain('surface.capabilities.auth')
    expect(session).not.toContain('usePreviewContext')

    const reveal = [
      fs.readFileSync(path.join(srcDir, 'composables/useRevealCycle.ts'), 'utf8'),
      fs.readFileSync(path.join(srcDir, 'composables/useRevealList.ts'), 'utf8'),
    ].join('\n')
    expect(reveal.match(/surface\.capabilities\.reveal/g)?.length).toBe(2)
    expect(reveal).not.toContain('usePreviewContext')
  })

  it('keeps the administrator shell private, Vue-powered and out of the sitemap', () => {
    const page = fs.readFileSync(path.join(srcDir, 'pages/admin/index.astro'), 'utf8')
    const rules = fs.readFileSync(path.resolve(here, '../firestore.rules'), 'utf8')
    expect(page).toContain('components/islands/admin/AdminIsland.vue')
    expect(page).toMatch(/<AdminIsland[^>]*client:load/)
    expect(page).toContain('noindex, nofollow, noarchive')
    expect(page).not.toContain('loadContent')
    expect(rules).toContain('function isAdmin()')
    expect(rules).toContain("request.auth.token.get('admin', false) == true")
    expect(rules).toContain('match /siteSettings/{settingsId}')
    expect(rules).toContain('match /siteSections/{sectionId}')
    expect(rules).toContain('match /forms/{messageId}')
    expect(rules).toContain("['approved', 'order', 'rating', 'quote', 'experienceIds', 'projectIds', 'author', 'updatedAt', 'schemaVersion']")
    expect(rules).toContain("existing.source == 'editorial'")
    expect(rules).toContain("data.author.diff(existing.author).affectedKeys().hasOnly(['photo', 'photoFocus', 'photoZoom'])")
    expect(rules).toContain("['provider', 'name', 'email', 'photoUrl', 'roles']")
    expect(fs.existsSync(path.resolve(here, '../workers/media/cloudflare.config.ts'))).toBe(true)
    expect(fs.existsSync(path.resolve(here, '../workers/publisher/cloudflare.config.ts'))).toBe(true)
    expect(fs.existsSync(path.resolve(here, '../workers/analytics/cloudflare.config.ts'))).toBe(true)
    expect(sitemapEntries({ site: new URL('https://example.test'), articles: [] })
      .some((entry) => entry.loc.includes('/admin/'))).toBe(false)
    expect(fs.readFileSync(path.join(srcDir, 'pages/robots.txt.ts'), 'utf8')).not.toContain("'Disallow: /admin/'")
  })

  it('keeps /admin/ a Vue SPA wrapped by one Astro document', () => {
    const adminPages = walk(path.join(srcDir, 'pages/admin'))
      .map((file) => path.relative(path.join(srcDir, 'pages'), file).replaceAll('\\', '/'))
      .sort()
    expect(adminPages).toEqual(['admin/index.astro', 'admin/tech-icons.json.ts'])

    const pageFile = path.join(srcDir, 'pages/admin/index.astro')
    const page = fs.readFileSync(pageFile, 'utf8')
    const vueImports = allImportsOf(pageFile)
      .map((specifier) => resolveImport(pageFile, specifier))
      .filter((target): target is string => Boolean(target?.endsWith('.vue')))
    expect(vueImports.map((file) => path.relative(srcDir, file).replaceAll('\\', '/'))).toEqual([
      'components/islands/admin/AdminIsland.vue',
    ])

    const forbiddenImports = [
      '@/layouts/Layout.astro',
      '@/styles/global.css',
      '@/lib/server/content',
      '@/scripts/',
      '@/components/chrome/',
      '@/components/home/',
      '@/components/projects/',
      '@/components/blog/',
      '@/components/reviews/',
    ]
    for (const specifier of allImportsOf(pageFile)) {
      expect(
        forbiddenImports.some((prefix) => specifier === prefix || specifier.startsWith(prefix)),
        `${specifier} must not be imported by the admin wrapper`,
      ).toBe(false)
    }

    expect(page).toContain('<!doctype html>')
    expect(page).toContain('<head>')
    expect(page).toContain('<body>')
    expect(page).toContain('noindex, nofollow, noarchive')
    expect(page).toMatch(/<meta\s+name="referrer"\s+content="no-referrer"/)
    expect(page).toContain('<noscript>')
    expect(page).toContain('class="skip-link"')
    expect(page).not.toContain('loadContent')
    expect(page).not.toContain('<slot')
    expect(page.match(/<AdminIsland\b/g)).toHaveLength(1)
    expect(page).toMatch(/<AdminIsland\b[^>]*client:load[^>]*\/>/)

    const island = fs.readFileSync(path.join(islandsDir, 'admin/AdminIsland.vue'), 'utf8')
    expect(island).toContain("import { withIslandContext } from '@/lib/withIslandContext'")
    expect(island).toContain("import AdminApp from '@/components/admin/vue/AdminApp.vue'")
    expect(island).toContain('withIslandContext(AdminApp)')

    const app = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminApp.vue'), 'utf8')
    expect(app).toContain("import AdminAccessGate from './AdminAccessGate.vue'")
    expect(app).toMatch(/loader:\s*\(\)\s*=>\s*import\('\.\/AdminWorkspace\.vue'\)/)
    expect(app).not.toContain('<slot')

    const workspace = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminWorkspace.vue'), 'utf8')
    expect(workspace).toContain('history.pushState')
    expect(workspace).toContain('history.replaceState')
    expect(workspace).toContain("window.addEventListener('popstate'")
    expect(workspace).toContain('new URLSearchParams(window.location.search)')
    expect(workspace).toContain('return `/admin/?${params.toString()}`')

    const adminSources = [
      ...walk(path.join(componentsDir, 'admin')),
      ...walk(path.join(islandsDir, 'admin')),
    ]
    expect(adminSources.filter((file) => file.endsWith('.astro'))).toEqual([])
  })

  it('keeps the admin application out of public entries', () => {
    const adminComponents = path.join(componentsDir, 'admin')
    const adminIsland = path.join(componentsDir, 'islands/admin')
    const adminLib = path.join(srcDir, 'lib/admin')
    const adminPage = path.join(srcDir, 'pages/admin/index.astro')
    const violations: string[] = []

    for (const file of files) {
      if (
        isInside(adminComponents, file)
        || isInside(adminIsland, file)
        || isInside(adminLib, file)
        || file === adminPage
      ) continue

      for (const specifier of allImportsOf(file)) {
        const target = resolveImport(file, specifier)
        if (
          specifier.startsWith('@/components/admin')
          || specifier.startsWith('@/lib/admin')
          || (target && (isInside(adminComponents, target) || isInside(adminLib, target)))
        ) {
          violations.push(`${path.relative(srcDir, file)} -> ${specifier}`)
        }
      }
    }

    expect(violations, 'Only the admin page and admin modules may import admin code').toEqual([])
  })

  it('keeps publication separate from saving an editorial record', () => {
    const nav = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminNav.vue'), 'utf8')
    const editor = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminEditorShell.vue'), 'utf8')
    const gate = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminAccessGate.vue'), 'utf8')
    const overview = fs.readFileSync(path.join(componentsDir, 'admin/vue/AdminOverview.vue'), 'utf8')

    expect(nav).not.toContain('Publicación al reconstruir')
    expect(nav).not.toContain('Publicación manual')
    expect(editor).not.toContain('Se publicará en la próxima compilación.')
    expect(overview).toContain('Publicar ahora')
    expect(editor).not.toContain('La publicación sigue siendo manual.')
    expect(editor).not.toContain('Falta reconstruir el sitio.')
    expect(gate).not.toContain('Guardar no publica:')
    expect(overview).not.toContain('Guardar no publica:')
  })

  it('keeps the Cloudflare site deployment assets explicit', () => {
    const root = path.resolve(here, '..')
    expect(fs.existsSync(path.join(root, 'cloudflare.config.ts'))).toBe(true)
    expect(fs.existsSync(path.join(root, 'scripts/verify-deploy.mjs'))).toBe(true)
    expect(fs.readFileSync(path.join(root, 'public/_headers'), 'utf8'))
      .toContain('X-Robots-Tag: noindex')
    expect(fs.readFileSync(path.join(root, 'public/_redirects'), 'utf8'))
      .toContain('/projects /proyectos/ 301')
  })

  it('keeps Astro redirects and production _redirects in sync', () => {
    const root = path.resolve(here, '..')
    const config = fs.readFileSync(path.join(root, 'astro.config.mjs'), 'utf8')
    const block = config.match(/redirects:\s*\{([\s\S]*?)\n\s*\},/)?.[1] ?? ''
    const astro = [...block.matchAll(/'([^']+)':\s*'([^']+)'/g)]
      .map(([, from, to]) => ({ from, to }))

    expect(astro.length).toBeGreaterThan(0)
    const expected = astro
      .flatMap(({ from, to }) => (
        from.endsWith('/') ? [from] : [from, `${from}/`]
      ).map((source) => ({ from: source, to, status: '301' })))
      .sort((a, b) => a.from.localeCompare(b.from))

    const file = fs.readFileSync(path.join(root, 'public/_redirects'), 'utf8')
      .trim()
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const [from, to, status] = line.trim().split(/\s+/)
        return { from, to, status }
      })
      .sort((a, b) => a.from.localeCompare(b.from))

    expect(file).toEqual(expected)
  })

  it('keeps the media trash synchronized with storage actions', () => {
    const storage = fs.readFileSync(path.join(componentsDir, 'admin/vue/storage/StorageBrowser.vue'), 'utf8')
    const trash = fs.readFileSync(path.join(componentsDir, 'admin/vue/storage/TrashBrowser.vue'), 'utf8')
    const page = fs.readFileSync(path.join(componentsDir, 'admin/vue/storage/AdminStorage.vue'), 'utf8')
    const mediaApi = fs.readFileSync(path.join(srcDir, 'lib/admin/mediaApi.ts'), 'utf8')

    expect(storage).toContain("emit('trashed')")
    expect(storage).toContain('refreshToken')
    expect(trash).toContain('watch(() => props.refreshToken')
    expect(trash).toContain("emit('restored'")
    expect(trash).toContain("document.addEventListener('visibilitychange'")
    expect(trash).toContain('discardTrash')
    expect(trash).toContain('Descartar definitivamente')
    expect(mediaApi).toContain("'/assets/discard'")
    expect(page).toContain('@trashed="onTrashed"')
    expect(page).toContain(':refresh-token="trashRevision"')
    expect(page).toContain('id="media-trash"')
  })

  it('keeps the Firebase web SDK out of the public content features', () => {
    const violations = publicContentFiles().filter((file) =>
      importsOf(file).some(
        (specifier) =>
          specifier === 'firebase' ||
          specifier.startsWith('firebase/') ||
          specifier.startsWith('@/lib/firebase'),
      ),
    )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })

  it('keeps EmailJS out of the initial bundle of the public content features', () => {
    const violations = publicContentFiles().filter((file) =>
      importsOf(file).some(
        (specifier) =>
          specifier === '@emailjs/browser' ||
          specifier.startsWith('@/lib/notifications'),
      ),
    )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })

  it('keeps public content components free of client-side data loading', () => {
    const contactForm = path.join(componentsDir, 'home/vue/ContactForm.vue')
    const forbiddenCall =
      /\b(?:fetch|sendBeacon)\s*\(|\bXMLHttpRequest\b|\b(?:getDocs|getDoc|onSnapshot|collection|httpsCallable)\s*\(/
    const forbiddenModule = (specifier: string) =>
      specifier === 'firebase' ||
      specifier.startsWith('firebase/') ||
      specifier.startsWith('@/lib/firebase') ||
      specifier.startsWith('@/lib/forms') ||
      specifier.startsWith('@/lib/auth') ||
      specifier.startsWith('@/lib/notifications')
    const violations: string[] = []
    for (const file of publicContentFiles()) {
      if (!/\.(astro|vue|ts)$/.test(file)) continue
      const relative = path.relative(srcDir, file)
      const source = stripComments(fs.readFileSync(file, 'utf8'))
      if (forbiddenCall.test(source)) violations.push(`${relative}: client-side data loading call`)
      for (const specifier of importsOf(file)) {
        if (forbiddenModule(specifier)) violations.push(`${relative}: static import of ${specifier}`)
      }
      // The contact form resolves the shared Google session and imports its
      // write repository lazily inside the submit handler; its own contract is
      // covered by the "only after an explicit submit" test.
      if (file !== contactForm) {
        for (const specifier of dynamicImportsOf(file)) {
          if (forbiddenModule(specifier)) {
            violations.push(`${relative}: dynamic import of ${specifier}`)
          }
        }
      }
    }
    expect(violations).toEqual([])
  })

  it('never uses client:only for public content', () => {
    const violations = files
      .filter((file) => file.endsWith('.astro'))
      .filter((file) => !isAdminFile(file))
      .filter((file) => /\bclient:only\b/.test(stripComments(fs.readFileSync(file, 'utf8'))))
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })

  it('loads the contact Firebase SDK only after an explicit submit', () => {
    const form = fs.readFileSync(path.join(componentsDir, 'home/vue/ContactForm.vue'), 'utf8')
    const staticImports = importsOf(path.join(componentsDir, 'home/vue/ContactForm.vue'))

    expect(
      staticImports.filter(
        (specifier) =>
          specifier === 'firebase' ||
          specifier.startsWith('firebase/') ||
          specifier.startsWith('@/lib/firebase') ||
          specifier.startsWith('@/lib/forms'),
      ),
    ).toEqual([])
    expect(staticImports).toContain('@/composables/useGoogleSession')
    expect(form).toContain("import('@/lib/forms/repository')")
    expect(form).toContain("import('@/lib/firebase/client')")
  })

  it('shares one Google session between the contact form and the reviews', () => {
    for (const relative of [
      'home/vue/ContactForm.vue',
      'reviews/vue/ReviewAccess.vue',
      'reviews/vue/ReviewPanel.vue',
    ]) {
      const source = fs.readFileSync(path.join(componentsDir, relative), 'utf8')
      expect(source).toContain("from '@/composables/useGoogleSession'")
    }
  })

  it('never imports firebase-admin from client-facing review code', () => {
    const clientFiles = [
      ...walk(path.join(componentsDir, 'reviews')),
      ...walk(path.join(srcDir, 'lib/reviews')),
      ...walk(path.join(srcDir, 'lib/firebase')),
      path.join(srcDir, 'composables/useGoogleSession.ts'),
      path.join(srcDir, 'composables/useReviewDraft.ts'),
      path.join(srcDir, 'composables/useReviewSubmission.ts'),
    ]
    const violations = clientFiles.filter((file) =>
      allImportsOf(file).some((specifier) => specifier === 'firebase-admin' || specifier.startsWith('firebase-admin/')),
    )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })

  it('keeps the review locale silent and inherited from the portfolio', () => {
    const panel = fs.readFileSync(
      path.join(componentsDir, 'reviews/vue/ReviewPanel.vue'),
      'utf8',
    )
    const draft = fs.readFileSync(
      path.join(srcDir, 'composables/useReviewDraft.ts'),
      'utf8',
    )
    const card = fs.readFileSync(
      path.join(componentsDir, 'reviews/vue/ReviewCard.vue'),
      'utf8',
    )

    expect(panel).not.toContain('draft.locale =')
    expect(panel).not.toContain('languageLabel')
    expect(draft).toContain('locale: options.locale')
    expect(card).not.toContain('review.locale.toUpperCase()')
  })

  it('renders publication errors next to the publish action', () => {
    const panel = fs.readFileSync(
      path.join(componentsDir, 'reviews/vue/ReviewPanel.vue'),
      'utf8',
    )
    const publishSection = panel.indexOf('copy.reviews.panel.sections.publish')
    const errorBlock = panel.indexOf('id="review-publish-error"')

    expect(publishSection).toBeGreaterThan(-1)
    expect(errorBlock).toBeGreaterThan(publishSection)
    expect(panel).toContain("alert?.focus({ preventScroll: true })")
    expect(panel).toContain('scrollIntoView')
  })

  it('keeps the server-only technology resolver out of Vue components', () => {
    const violations = files
      .filter((file) => file.endsWith('.vue'))
      .filter((file) =>
        allImportsOf(file).some((specifier) => specifier === '@/lib/server/techIcons'),
      )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })

  it('keeps server-only modules out of Vue components', () => {
    const violations = files
      .filter((file) => file.endsWith('.vue'))
      .flatMap((file) =>
        allImportsOf(file)
          .filter(
            (specifier) =>
              specifier === 'firebase-admin'
              || specifier.startsWith('firebase-admin/')
              || specifier === '@/lib/server'
              || specifier.startsWith('@/lib/server/'),
          )
          .map((specifier) => `${path.relative(srcDir, file)} -> ${specifier}`),
      )
    expect(violations).toEqual([])
  })

  it('keeps simple-icons imports in the brand module, the server resolver and the preview catalog', () => {
    const allowed = new Set([
      path.join(componentsDir, 'ui/brand-icons.ts'),
      path.join(srcDir, 'lib/server/techIcons.ts'),
      path.join(srcDir, 'pages/admin/tech-icons.json.ts'),
    ])
    const violations = files
      .filter((file) => !allowed.has(file))
      .filter((file) =>
        allImportsOf(file).some(
          (specifier) => specifier === 'simple-icons' || specifier.startsWith('simple-icons/'),
        ),
      )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
    const previewResolverUsers = files
      .filter((file) => allImportsOf(file).some((specifier) => specifier.endsWith('/previewTechIcons')))
      .map((file) => path.relative(srcDir, file))
    expect(previewResolverUsers.sort()).toEqual(['components/admin/vue/AdminPreviewPane.vue', 'components/admin/vue/preview/previewModel.ts'])
  })

  it('keeps Lucide framework packages in their render layer', () => {
    const astroViolations = files
      .filter((file) => file.endsWith('.astro'))
      .filter((file) => allImportsOf(file).some((specifier) => specifier === '@lucide/vue'))
    const vueViolations = files
      .filter((file) => file.endsWith('.vue'))
      .filter((file) => allImportsOf(file).some((specifier) => specifier === '@lucide/astro'))
    expect([
      ...astroViolations.map((file) => path.relative(srcDir, file)),
      ...vueViolations.map((file) => path.relative(srcDir, file)),
    ]).toEqual([])
  })

  it('keeps icon primitives free of raw HTML injection', () => {
    for (const file of [
      path.join(componentsDir, 'ui/astro/UiIcon.astro'),
      path.join(componentsDir, 'ui/vue/UiIcon.vue'),
      path.join(componentsDir, 'ui/vue/TechIcon.vue'),
    ]) {
      const source = fs.readFileSync(file, 'utf8')
      expect(source).not.toMatch(/\bset:html\b|\bv-html\b/)
    }
  })

  it('wraps every hydrated island entry with withIslandContext', () => {
    const entries = walk(islandsDir).filter((file) => file.endsWith('Island.vue'))
    const violations = entries.filter(
      (file) => !fs.readFileSync(file, 'utf8').includes('withIslandContext'),
    )
    expect(violations.map((file) => path.relative(srcDir, file))).toEqual([])
  })
  it('keeps fixture content synthetic and independent from editorial source modules', () => {
    const fixtureFile = path.join(srcDir, 'lib/server/fixtures.ts')
    const source = fs.readFileSync(fixtureFile, 'utf8')
    const forbiddenImports = allImportsOf(fixtureFile).filter((specifier) =>
      /(?:^|\/)(?:aiContent|aiConcepts|aiStack)$/.test(specifier)
      || specifier === '@/data/content'
      || specifier === '../data/content',
    )
    expect(forbiddenImports).toEqual([])
    for (const token of ['saidlucena519@gmail.com', 'Said Lucena', 'NorthSideBoy', 'Caracas']) {
      expect(source, `fixture source must not contain production data: ${token}`).not.toContain(token)
    }
    for (const file of ['aiContent.ts', 'aiConcepts.ts', 'aiStack.ts']) {
      expect(fs.existsSync(path.join(srcDir, 'data', file))).toBe(false)
    }
  })

  it('keeps static Firebase client imports out of SSR-rendered Vue and public composables', () => {
    const staticValueImports = (file: string): string[] => {
      const source = stripComments(fs.readFileSync(file, 'utf8'))
      const imports: string[] = []
      for (const match of source.matchAll(/\bimport\s+(?!type\b)([\s\S]*?)\s+from\s+(['"])([^'"]+)\2/g)) {
        imports.push(match[3]!)
      }
      for (const match of source.matchAll(/\bimport\s+(['"])([^'"]+)\1/g)) imports.push(match[2]!)
      return imports
    }
    const forbidden = (specifier: string) =>
      specifier === 'firebase'
      || specifier.startsWith('firebase/')
      || specifier === '@/lib/firebase'
      || specifier.startsWith('@/lib/firebase/')
    const candidates = [
      ...walk(componentsDir).filter((file) => file.endsWith('.vue') && !isInside(path.join(componentsDir, 'admin'), file)),
      ...walk(path.join(srcDir, 'composables')).filter((file) => file.endsWith('.ts')),
    ]
    const violations = candidates.flatMap((file) =>
      staticValueImports(file)
        .filter(forbidden)
        .map((specifier) => `${path.relative(srcDir, file)} -> ${specifier}`),
    )
    expect(violations).toEqual([])
  })
})
