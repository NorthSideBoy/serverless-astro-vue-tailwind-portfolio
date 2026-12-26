import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { spawn, type ChildProcess } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { chromium, type Browser, type Page } from 'playwright'
import { createServer } from 'node:net'
import { aiConcepts } from '../src/data/aiConcepts'
import { aiStackTools } from '../src/data/aiStack'
import { FIXTURE_IDS } from '../src/lib/server/fixtures'

let server: ChildProcess
let browser: Browser
let base: string
const deepLink = `project-${FIXTURE_IDS.projectMvc}`

beforeAll(async () => {
  const port = await new Promise<number>((resolve, reject) => {
    const probe = createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      probe.close(() => resolve(typeof address === 'object' && address ? address.port : 4323))
    })
  })
  base = `http://127.0.0.1:${port}`
  server = spawn('node', ['--env-file-if-exists=.env', './node_modules/.bin/astro', 'preview', '--ignore-lock', '--host', '127.0.0.1', '--port', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('preview server did not start')), 20_000)
    server.stdout?.on('data', (chunk: Buffer) => {
      if (!chunk.toString().includes(base)) return
      clearTimeout(timeout)
      resolve()
    })
    server.once('exit', (code) => reject(new Error(`preview exited with ${code}`)))
  })
  browser = await chromium.launch()
}, 30_000)

afterAll(async () => {
  await browser?.close()
  server?.kill()
})

async function openPage(options: { javaScriptEnabled?: boolean; viewport?: { width: number; height: number } } = {}) {
  const page = await browser.newPage(options)
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.hostname === '127.0.0.1') return route.continue()
    return route.abort()
  })
  await page.route('**/images/tech-icons/fixture.svg', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z"/></svg>',
    }),
  )
  await page.route('**/images/fixture/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        'base64',
      ),
    }),
  )
  return page
}

async function goto(page: Page, path: string) {
  await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' })
}

async function waitForHydration(page: Page) {
  await page.waitForSelector('astro-island[client="load"]:not([ssr])', { state: 'attached' })
}

async function waitForContactHydration(page: Page) {
  await page.locator('#contact').scrollIntoViewIfNeeded()
  await expect
    .poll(() =>
      page
        .locator('#contact')
        .evaluate((element) => !element.closest('astro-island')?.hasAttribute('ssr')),
    )
    .toBe(true)
}

describe('rendered portfolio', () => {
  it('expands technology lists independently and restores keyboard focus when collapsed', async () => {
    const page = await openPage({ viewport: { width: 375, height: 812 } })
    await goto(page, '/#experience')
    const experience = page.locator('#experience [data-tech-list]')
    const featured = page.locator('[data-featured-project] [data-tech-list]')
    const carousel = page.locator('[data-carousel-item] [data-tech-list]')
    for (const [list, limit, extra] of [[experience, 6, 2], [featured, 6, 2], [carousel, 2, 1]] as const) {
      await list.scrollIntoViewIfNeeded()
      await expect.poll(() => list.evaluate(el => !el.closest('astro-island[ssr]'))).toBe(true)
      const toggle = list.locator('[data-tech-toggle]')
      const links = list.locator('a:visible')
      expect(await links.count()).toBe(limit)
      expect(await toggle.innerText()).toContain(`+${extra}`)
      expect(await toggle.getAttribute('aria-controls')).toBe(await list.getAttribute('id'))
      expect(await toggle.locator('[data-icon="chevron-down"]').count()).toBe(1)
      expect(await toggle.evaluate(el => el.previousElementSibling?.getBoundingClientRect().top === el.getBoundingClientRect().top)).toBe(true)
      await toggle.press('Enter')
      expect(await links.count()).toBe(limit + extra)
      expect(await links.nth(limit).evaluate(el => document.activeElement === el)).toBe(true)
      expect(await toggle.getAttribute('aria-expanded')).toBe('true')
      const collapse = list.getByRole('button', { name: 'Mostrar menos' })
      expect(await collapse.locator('[data-icon="chevron-up"]').count()).toBe(1)
      expect(await collapse.evaluate(el => el.getBoundingClientRect().top >= el.previousElementSibling!.getBoundingClientRect().bottom + 5)).toBe(true)
      expect(await page.locator('[data-tech-toggle][aria-expanded="true"]').count()).toBe(1)
      expect(await list.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      await collapse.click()
      expect(await links.count()).toBe(limit)
      expect(await toggle.evaluate(el => document.activeElement === el)).toBe(true)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width: 320, height: 812 })
    await goto(page, '/en/projects/')
    await waitForHydration(page)
    const index = page.locator('[data-tech-list]').first()
    expect(await index.locator('a:visible').count()).toBe(3)
    expect(await page.locator('[data-tech-toggle]').count()).toBe(1)
    await index.getByRole('button', { name: /Show more technologies/ }).click()
    expect(await index.locator('a:visible').count()).toBe(8)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await index.getByRole('button', { name: 'Show less' }).press('Space')
    expect(await index.locator('a:visible').count()).toBe(3)
    await page.close()
  })

  it('keeps all technology links available without scripting', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/')
    expect(await page.locator('#experience [data-tech-reference]:visible').count()).toBe(8)
    expect(await page.locator('#projects [data-tech-reference]:visible').count()).toBe(11)
    expect(await page.locator('[data-tech-list] button:visible').count()).toBe(0)
    await page.close()
  })

  it('renders the AI chapter as three stacked bilingual editorial subsections', async () => {
    for (const width of [320, 375, 1440]) {
      const page = await openPage({ javaScriptEnabled: false, viewport: { width, height: 900 } })
      await goto(page, '/#ai')
      const ai = page.locator('#ai')
      await ai.scrollIntoViewIfNeeded()
      const methods = ai.locator('article[data-ai-method]')
      expect(await ai.locator('.ai-subsection').count()).toBe(2)
      expect(await methods.count()).toBe(6)
      const links = ai.locator('[data-ai-method] [data-tech-reference]')
      expect(await links.count()).toBe(19)
      expect(await methods.evaluateAll(nodes => nodes.every(node => node.querySelector('[data-tech-reference]')))).toBe(true)
      expect(await ai.locator('[data-ai-tool-group], [data-ai-tool]').count()).toBe(0)
      expect(await ai.locator('details, summary').count()).toBe(0)
      expect(await ai.locator('[data-ai-integration]').count()).toBe(6)
      expect(await ai.locator('[data-ai-integration] [data-ai-sketch]').count()).toBe(6)
      const sdd = ai.locator(`[data-tech-reference="${aiConcepts.sdd.id}"]`)
      expect(await sdd.getAttribute('href')).toBe('https://en.wikipedia.org/wiki/Spec-driven_development')
      expect(await sdd.getAttribute('target')).toBe('_blank')
      expect(await sdd.getAttribute('rel')).toBe('noopener noreferrer')
      const openCodeId = aiStackTools.find(tool => tool.name === 'OpenCode')!.id
      expect(await ai.locator(`[data-tech-reference="${openCodeId}"]`).getAttribute('href')).toBe('https://opencode.ai/')
      expect(await ai.locator(`[data-tech-reference="${openCodeId}"]`).evaluate(el => getComputedStyle(el).getPropertyValue('--tech-color-dark').trim())).toBe('#e6eef2')
      expect(await ai.getByText('Acceptance criteria', { exact: true }).isVisible()).toBe(true)
      expect(await ai.locator('input, textarea, select, astro-island').count()).toBe(0)
      expect(await ai.getByText('Desarrollo guiado por especificaciones', { exact: true }).isVisible()).toBe(true)
      expect(await ai.getByText('OpenCode', { exact: true }).isVisible()).toBe(true)
      expect(await ai.getByText('LM Studio', { exact: true }).isVisible()).toBe(true)
      expect(await ai.getByText('Búsqueda semántica y RAG', { exact: true }).isVisible()).toBe(true)
      expect(await ai.locator('a[href$="#contact"]').count()).toBe(1)
      expect(await ai.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
      if (width === 375) {
        await goto(page, '/en/#ai')
        await ai.scrollIntoViewIfNeeded()
        expect(await ai.getByText('How I work with AI', { exact: true }).isVisible()).toBe(true)
        expect(await ai.getByText('Semantic search and RAG', { exact: true }).isVisible()).toBe(true)
        expect(await ai.getByText('Cómo trabajo con IA', { exact: true }).count()).toBe(0)
        expect(await methods.count()).toBe(6)
      }
      await page.close()
    }
  })

  it('plays AI product sketches on view, loops them while visible, and keeps them static with reduced motion', async () => {
    const page = await openPage({ viewport: { width: 1280, height: 900 } })
    await goto(page, '/#ai')
    const firstSketch = page.locator('#ai [data-ai-sketch]').first()
    await firstSketch.scrollIntoViewIfNeeded()
    await expect.poll(() => firstSketch.getAttribute('class')).toContain('is-playing')
    await expect.poll(() => firstSketch.getAttribute('class'), { timeout: 5000 }).toContain('is-live')
    const liveAnimation = await firstSketch.locator('.ai-live').first().evaluate((element) => {
      const style = getComputedStyle(element)
      return { name: style.animationName, iterationCount: style.animationIterationCount }
    })
    expect(liveAnimation.name).not.toBe('none')
    expect(liveAnimation.iterationCount).toBe('infinite')
    const timeline = await firstSketch.locator('.ai-live').first().evaluateHandle(element => {
      const animation = element.getAnimations()[0]
      animation.currentTime = (animation.effect?.getTiming().delay ?? 0) + 600
      return animation
    })

    await page.evaluate(() => {
      document.documentElement.style.scrollBehavior = 'auto'
      window.scrollTo(0, 0)
    })
    await expect.poll(async () => (await firstSketch.getAttribute('class')) ?? '').not.toContain('is-live')
    expect(await firstSketch.getAttribute('class')).toContain('is-playing')
    await expect.poll(() => timeline.evaluate(animation => animation.playState)).toBe('paused')
    const pausedAt = await timeline.evaluate(async animation => {
      await animation.ready
      return Number(animation.currentTime)
    })
    expect(pausedAt).toBeGreaterThan(600)

    await firstSketch.scrollIntoViewIfNeeded()
    await expect.poll(() => firstSketch.getAttribute('class')).toContain('is-live')
    await expect.poll(() => timeline.evaluate(animation => Number(animation.currentTime))).toBeGreaterThan(pausedAt)
    await timeline.dispose()

    for (const sketch of await page.locator('[data-ai-sketch]').all()) {
      await sketch.scrollIntoViewIfNeeded()
      await expect.poll(() => sketch.getAttribute('class')).toContain('is-live')
      expect(await sketch.locator('.ai-live').evaluateAll(marks =>
        marks.length > 0 && marks.every(mark => mark.getAnimations().some(animation =>
          animation.playState === 'running' && animation.effect?.getTiming().iterations === Infinity,
        )),
      )).toBe(true)
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect.poll(() => page.locator('[data-ai-sketch].is-live').count()).toBe(0)
    await expect.poll(() => page.locator('[data-ai-sketch]').evaluateAll(sketches =>
      sketches.flatMap(sketch => sketch.getAnimations({ subtree: true })).length,
    )).toBe(0)
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    const lastSketch = page.locator('[data-ai-sketch]').last()
    await lastSketch.evaluate(sketch => sketch.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await expect.poll(() => lastSketch.getAttribute('class')).toContain('is-live')
    expect(await lastSketch.evaluate(sketch => {
      const animations = sketch.getAnimations({ subtree: true })
      return animations.length > 0 && animations.every(animation => animation.effect?.getTiming().iterations === Infinity)
    })).toBe(true)
    await page.close()

    const reduced = await openPage({ viewport: { width: 1280, height: 900 } })
    await reduced.emulateMedia({ reducedMotion: 'reduce' })
    await goto(reduced, '/#ai')
    const staticSketch = reduced.locator('#ai [data-ai-sketch]').first()
    await staticSketch.scrollIntoViewIfNeeded()
    await reduced.waitForTimeout(250)
    expect(await reduced.locator('#ai [data-ai-sketch].is-playing').count()).toBe(0)
    expect(await reduced.locator('#ai [data-ai-sketch].is-live').count()).toBe(0)
    expect(
      await staticSketch.locator('.ai-live').first().evaluate(element => getComputedStyle(element).animationName),
    ).toBe('none')
    await reduced.close()
  })

  it('keeps the video playhead on the progress line through playback and reset', async () => {
    const page = await openPage({ viewport: { width: 375, height: 810 } })
    await goto(page, '/#ai')
    const media = page.locator('[data-ai-sketch-variant="media"]')
    await media.scrollIntoViewIfNeeded()
    await expect.poll(() => media.getAttribute('class')).toContain('is-live')
    const gaps = await media.evaluate(sketch => {
      const line = sketch.querySelector<SVGLineElement>('.ai-live-progress')!
      const head = sketch.querySelector<SVGCircleElement>('.ai-live-playhead')!
      const [track] = line.getAnimations()
      const { delay = 0, duration } = track.effect!.getComputedTiming()
      const animations = sketch.getAnimations({ subtree: true })
      animations.forEach(animation => animation.pause())
      return [0, 0.2, 0.42, 0.54, 0.75, 1].map(phase => {
        animations.forEach(animation => { animation.currentTime = delay + phase * Number(duration) })
        const tip = new DOMPoint(line.x2.baseVal.value, line.y2.baseVal.value).matrixTransform(line.getScreenCTM()!)
        const center = new DOMPoint(head.cx.baseVal.value, head.cy.baseVal.value).matrixTransform(head.getScreenCTM()!)
        return Math.abs(tip.x - center.x)
      })
    })
    expect(Math.max(...gaps)).toBeLessThan(0.5)
    await page.close()
  })

  it('renders only a neutral noindex administrator shell before authentication', async () => {
    for (const width of [390, 1440]) {
      const page = await openPage({ javaScriptEnabled: false, viewport: { width, height: 900 } })
      await goto(page, '/admin/')
      expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain('noindex')
      expect(await page.locator('link[rel="canonical"]').count()).toBe(0)
      expect(await page.locator('astro-island').count()).toBe(1)
      const island = page.locator('astro-island').first()
      expect(await island.getAttribute('client')).toBe('load')
      expect(await island.getAttribute('ssr')).not.toBeNull()
      expect(await island.getAttribute('component-url')).toContain('/_astro/AdminIsland.')
      expect(await page.locator('header.site-header, footer.site-footer, body > header, body > footer').count()).toBe(0)
      expect(await page.locator('main#main').count()).toBe(1)
      expect(await page.locator('main#main').textContent()).toContain('Iniciar sesión')
      expect(await page.locator('.workspace').count()).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
      await page.close()
    }
  })

  it('serves the same admin SPA shell for query-string routes and refreshes', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    for (const path of ['/admin/?modulo=proyectos&id=abc', '/admin/?modulo=articles&nuevo=1']) {
      await goto(page, path)
      expect(await page.locator('astro-island').count()).toBe(1)
      expect(await page.locator('astro-island').getAttribute('client')).toBe('load')
      expect(await page.locator('main#main').textContent()).toContain('Iniciar sesión')
      expect(await page.locator('.workspace').count()).toBe(0)
    }
    await page.close()
  })

  it('keeps the name above chapter titles without clipping at narrow widths', async () => {
    for (const [width, heroMin, chapterMax] of [
      [320, 35, 31],
      [390, 43, 35],
      [768, 64, 42],
      [1440, 88, 50],
    ] as const) {
      const page = await openPage({ javaScriptEnabled: false, viewport: { width, height: 900 } })
      for (const path of ['/', '/en/']) {
        await goto(page, path)
        await page.evaluate(() => document.fonts.ready)
        const sizes = await page.evaluate(() => {
          const hero = document.querySelector<HTMLElement>('#hero-title')!
          const chapter = document.querySelector<HTMLElement>('#services-title')!
          const about = document.querySelector<HTMLElement>('#about-title')!
          const content = hero.parentElement!
          const heroRange = document.createRange()
          heroRange.selectNodeContents(hero)
          return {
            hero: parseFloat(getComputedStyle(hero).fontSize),
            about: parseFloat(getComputedStyle(about).fontSize),
            chapter: parseFloat(getComputedStyle(chapter).fontSize),
            heroRight: heroRange.getBoundingClientRect().right,
            contentRight: content.getBoundingClientRect().right,
          }
        })
        expect(sizes.hero).toBeGreaterThanOrEqual(heroMin)
        expect(sizes.hero).toBeGreaterThan(sizes.about)
        expect(await page.locator('#about-title').innerText()).toBe(path === '/' ? 'Hola, soy Said' : "Hi, I'm Said")
        expect(await page.locator('#about-title > *').count()).toBe(0)
        expect(sizes.about).toBeGreaterThan(sizes.chapter)
        expect(sizes.chapter).toBeLessThanOrEqual(chapterMax)
        expect(sizes.heroRight).toBeLessThanOrEqual(sizes.contentRight + 1)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
      }

      const email = page.locator('#contact a[href^="mailto"] span.truncate')
      expect(await email.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(
        (await email.evaluate((node) => node.clientWidth)) + 1,
      )
      await page.close()
    }
  })

  it('uses one spacious header rhythm and description size across chapters and pages', async () => {
    for (const [width, gap, leadSize, sectionPadding] of [
      [320, 48, 16, 72],
      [390, 48, 16, 72],
      [768, 64, 18, 104],
      [1440, 80, 18, 144],
    ] as const) {
      const page = await openPage({ javaScriptEnabled: false, viewport: { width, height: 900 } })
      await goto(page, '/')
      for (const id of ['about', 'services', 'skills', 'stack', 'ai', 'experience', 'projects', 'education', 'certifications', 'blog', 'testimonials', 'contact']) {
        const section = page.locator(`#${id}`)
        expect(await section.evaluate((node) => parseFloat(getComputedStyle(node).paddingTop))).toBe(sectionPadding)
        if (id === 'about') {
          expect(await section.locator('.shell > div').first().evaluate((node) => parseFloat(getComputedStyle(node).marginBottom))).toBe(gap)
          const composition = section.locator('.shell > div').nth(1)
          expect(await composition.locator(':scope > div').first().locator('.about-plate').count()).toBe(1)
          expect(await composition.locator(':scope > div').nth(1).locator('#about-title').count()).toBe(1)
          continue
        }
        const header = section.locator('.section-header')
        expect(await header.evaluate((node) => parseFloat(getComputedStyle(node).marginBottom))).toBe(gap)
        const lead = header.locator('.section-lead')
        if (await lead.count()) {
          expect(await lead.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBe(leadSize)
          expect(await lead.evaluate((node) => parseFloat(getComputedStyle(node).lineHeight))).toBeCloseTo(leadSize * 1.7, 1)
          expect(await lead.evaluate((node) => node.getBoundingClientRect().top - node.previousElementSibling!.getBoundingClientRect().bottom)).toBeCloseTo(16, 0)
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)

      for (const path of ['/proyectos/', '/blog/', '/blog/fixture-article/', '/resenas/panel/']) {
        await goto(page, path)
        const lead = page.locator('main > section:first-child .section-lead')
        expect(await lead.evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBe(leadSize)
        expect(await lead.evaluate((node) => node.getBoundingClientRect().top - node.previousElementSibling!.getBoundingClientRect().bottom)).toBeCloseTo(16, 0)
        const visualGap = await page.evaluate(() => {
          const header = document.querySelector('main > section:first-child .section-marker')!
          const content = document.querySelector('main > section:nth-child(2) .shell > :first-child')!
          return content.getBoundingClientRect().top - header.getBoundingClientRect().bottom
        })
        expect(visualGap).toBeGreaterThanOrEqual(gap)
        expect(visualGap).toBeLessThan(gap + 2)
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1)
      }
      await goto(page, '/resenas/escribir/')
      expect(await page.locator('.section-header').evaluate((node) => parseFloat(getComputedStyle(node).marginBottom))).toBe(gap)
      expect(await page.locator('.section-lead').evaluate((node) => parseFloat(getComputedStyle(node).fontSize))).toBe(leadSize)
      await page.close()
    }
  }, 45_000)

  it('serves article content and project cards before Vue hydrates', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/blog/fixture-article/')
    expect(await page.locator('.article-body h2').first().textContent()).toContain('Introducción')
    expect(await page.locator('a[href^="#fn-"]').count()).toBeGreaterThan(0)
    expect(await page.locator('a[href="https://example.com"]').count()).toBeGreaterThan(0)
    expect(await page.locator('.article-body blockquote').count()).toBe(1)
    expect(await page.locator('.article-body ol li').count()).toBeGreaterThan(1)
    expect(await page.locator('.article-body pre code').count()).toBe(1)
    expect(await page.locator('.article-gallery figure').count()).toBe(2)
    expect(await page.locator('.article-body table').count()).toBe(1)
    expect(await page.locator('.article-body iframe[title="Vídeo de prueba"]').count()).toBe(1)
    expect(await page.locator('.article-body a[download]').count()).toBe(1)
    expect(await page.getByRole('link', { name: /Trabajemos juntos/ }).first().getAttribute('href')).toBe('/#contact')
    expect(await page.locator('article').first().textContent()).toContain('Said Lucena')
    expect(await page.content()).not.toContain('andrea.rivas@example.com')
    await goto(page, '/proyectos/')
    expect(await page.locator('[data-project-card]').count()).toBeGreaterThan(1)
    expect(await page.locator('#projects-grid a[href^="https://"]').count()).toBeGreaterThan(0)
    await page.close()
  })

  it('renders the other projects lead as inline rich text', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    for (const path of ['/', '/en/']) {
      await goto(page, path)
      const lead = page.locator('#more-projects-title + p')
      expect(await lead.textContent()).toBe('Fixture more')
      expect(await lead.locator('strong, em, a').count()).toBe(0)
    }
    await page.close()
  })

  it('separates project links from GitHub repository badges in public views', async () => {
    const page = await openPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
    for (const [path, linksLabel, repositoriesLabel, opensLabel] of [
      ['/proyectos/', 'ENLACES', 'REPOSITORIOS', /pestaña nueva/i],
      ['/en/projects/', 'LINKS', 'REPOSITORIES', /new tab/i],
      ['/', 'ENLACES', 'REPOSITORIOS', /pestaña nueva/i],
      ['/en/', 'LINKS', 'REPOSITORIES', /new tab/i],
    ] as const) {
      await goto(page, path)
      const resources = page.locator('[data-project-resources]').first()
      expect(await resources.count()).toBe(1)
      expect(
        await resources
          .locator('[data-project-resource-group]')
          .evaluateAll((groups) => groups.map((group) => group.getAttribute('data-project-resource-group'))),
      ).toEqual(['links', 'repositories'])

      const linkGroup = resources.locator('[data-project-resource-group="links"]')
      const repositoryGroup = resources.locator('[data-project-resource-group="repositories"]')
      expect(await linkGroup.locator('p').textContent()).toContain(linksLabel)
      expect(await repositoryGroup.locator('p').textContent()).toContain(repositoriesLabel)
      expect(await linkGroup.locator('a[data-project-link]').count()).toBe(1)
      expect(await linkGroup.locator('a[data-project-link]').getAttribute('href')).toBe(
        'https://example.com/fixture-demo',
      )
      expect(await linkGroup.locator('svg[data-icon="arrow-up-right"]').count()).toBe(1)
      expect(await linkGroup.locator('svg[data-icon="github"]').count()).toBe(0)

      const repository = repositoryGroup.locator('a[data-project-repository]')
      expect(await repository.count()).toBe(1)
      expect(await repository.getAttribute('href')).toBe(
        'https://github.com/NorthSideBoy/mvc-boilerplate',
      )
      expect(await repository.getAttribute('target')).toBe('_blank')
      expect(await repository.getAttribute('rel')).toBe('noreferrer')
      expect(await repository.getAttribute('title')).toBe('NorthSideBoy/mvc-boilerplate')
      expect(await repository.locator('svg[data-icon="github"]').count()).toBe(1)
      expect(await repository.locator('svg[data-icon="arrow-up-right"]').count()).toBe(0)
      expect(await repository.locator('span.sr-only').textContent()).toMatch(opensLabel)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391)
    }
    await page.close()
  })

  it('filters project cards with the keyboard and restores a deep-linked card', async () => {
    const page = await openPage()
    await goto(page, `/proyectos/#${deepLink}`)
    await waitForHydration(page)
    await page.waitForSelector(`#${deepLink}`, { state: 'visible' })
    expect(await page.evaluate(() => document.activeElement?.id)).toBe(deepLink)
    const collaborations = page.locator('button[aria-controls="projects-grid"]').nth(2)
    await collaborations.focus()
    await collaborations.press('Enter')
    expect(await collaborations.getAttribute('aria-pressed')).toBe('true')
    expect(await page.locator('[data-project-card][hidden]').count()).toBe(1)
    expect(await page.locator('[data-project-card]:visible').count()).toBe(1)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForHydration(page)
    await page.waitForSelector(`#${deepLink}`, { state: 'visible' })
    await page.close()
  })

  it('shares the theme across independent islands and persists it', async () => {
    const page = await openPage()
    await goto(page, '/')
    const toggle = page.locator('header [data-theme-toggle]').first()
    const before = await page.evaluate(() => document.documentElement.dataset.theme)
    await toggle.click()
    const after = before === 'dark' ? 'light' : 'dark'
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(after)
    expect(await page.evaluate(() => localStorage.getItem('sl-theme'))).toBe(after)
    await page.reload({ waitUntil: 'domcontentloaded' })
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(after)
    await page.close()
  })


  it('keeps static home sections readable without Vue and exposes one skip link target', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/')
    expect(await page.locator('#about h2').count()).toBe(1)
    expect(await page.locator('#about').textContent()).toContain('Párrafo de prueba de Sobre mí con')
    expect(await page.locator('#about strong').textContent()).toBe('negrita')
    expect(await page.locator('#about a[href="https://example.com/about"]').count()).toBe(1)
    expect(await page.locator('#about ul li').textContent()).toContain('Elemento de lista de prueba')
    expect(await page.locator('#about').textContent()).toContain('Ubicación')
    expect(await page.locator('#services article').count()).toBeGreaterThan(2)
    expect(await page.locator('#services').textContent()).toContain('Descripción del servicio principal.')
    expect(await page.locator('#skills').textContent()).toContain('Descripción del área.')
    expect(await page.locator('#skills').textContent()).toContain('Descripción de la práctica.')
    expect(await page.locator('#stack a[href^="https://"]').count()).toBeGreaterThan(0)
    expect(await page.locator('#stack [data-tech-icon="typescript"]').count()).toBe(1)
    expect(await page.locator('#stack [data-tech-icon="astro"]').count()).toBe(1)
    expect(await page.locator('#stack [data-tech-icon="Fixture Custom"]').count()).toBe(1)
    expect(await page.locator('#experience article').count()).toBeGreaterThan(0)
    expect(await page.locator('#education article').count()).toBeGreaterThan(0)
    expect(await page.locator('#certifications article').count()).toBeGreaterThan(0)
    expect(await page.locator('#blog [data-blog-card]').count()).toBeGreaterThan(0)
    expect(await page.locator('#testimonials figure').count()).toBe(1)
    expect(
      await page.locator('#testimonials').evaluate((node) => !node.closest('astro-island')),
    ).toBe(true)
    expect(await page.locator('#testimonials [data-rating="5"]').count()).toBe(1)
    expect(await page.locator('#testimonials a[href="/resenas/escribir/"]').count()).toBe(1)
    expect(await page.locator('#testimonials a[href="/resenas/escribir/"]').textContent()).toContain(
      'Dejar una reseña',
    )
    expect(
      await page.locator('#testimonials a[href="mailto:andrea.rivas@example.com"]').count(),
    ).toBe(1)
    expect(await page.locator('#testimonials [data-review-google]').count()).toBe(1)
    expect(await page.locator('#testimonials').textContent()).toContain(
      'andrea.rivas@example.com',
    )
    expect(await page.locator('#top h1').count()).toBe(1)
    expect(await page.locator('#top .identity-plate[role="img"]').count()).toBe(1)
    expect(await page.locator('[data-stats]').textContent()).toContain('años')
    expect(await page.locator('[data-scramble]').count()).toBeGreaterThan(0)
    expect(await page.locator('#skills [role="tab"]').count()).toBe(5)
    expect(await page.locator('#contact a[href^="mailto:"]').count()).toBeGreaterThanOrEqual(1)
    expect(await page.locator('header nav a').count()).toBeGreaterThan(0)
    expect(await page.locator('footer nav a').count()).toBeGreaterThan(0)
    expect(await page.locator('astro-island[client="load"]').count()).toBe(0)
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await page.locator('a.skip-link[href="#main"]').count()).toBe(1)
    await page.close()
  })

  it('links the CV to its R2 URL and disables the download when a locale has no file', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/')
    expect(await page.locator('#experience a[href="/files/said-lucena-cv.pdf"]').count()).toBe(1)
    expect(await page.locator('#experience a[href="/cv/said-lucena-cv.pdf"]').count()).toBe(0)
    expect(await page.locator('#experience button[disabled]').count()).toBe(0)

    await goto(page, '/en/')
    const disabled = page.locator('#experience button[disabled]')
    expect(await disabled.count()).toBe(1)
    expect(await disabled.textContent()).toContain('Download CV (ES)')
    expect(await page.locator('#experience a[type="application/pdf"]').count()).toBe(0)
    expect(await page.locator('#experience a[href="/cv/said-lucena-cv.pdf"]').count()).toBe(0)
    await page.close()
  })

  it('renders the shared icon set in server HTML and after hydration', async () => {
    const ssr = await openPage({ javaScriptEnabled: false })
    await goto(ssr, '/')

    for (const name of [
      'menu',
      'x',
      'sun',
      'moon',
      'mail',
      'copy',
      'check',
      'github',
      'google',
      'whatsapp',
      'arrow-right',
      'arrow-up-right',
    ]) {
      expect(await ssr.locator(`svg[data-icon="${name}"]`).count()).toBeGreaterThan(0)
    }

    expect(
      await ssr
        .locator('svg[data-icon]')
        .evaluateAll((nodes) =>
          nodes.every((node) => node.getAttribute('aria-hidden') === 'true'),
        ),
    ).toBe(true)
    expect(
      await ssr.locator('header button[aria-controls="mobile-menu"]').getAttribute('aria-label'),
    ).toBeTruthy()
    expect(
      await ssr.locator('header [data-theme-toggle]').first().getAttribute('aria-label'),
    ).toBeTruthy()

    const totalIcons = await ssr.locator('svg[data-icon]').count()

    await goto(ssr, '/blog/fixture-article/')
    const externalLink = ssr.locator('.article-body p a[href="https://example.com"]').first()
    expect(await externalLink.locator('svg[data-icon="arrow-up-right"]').count()).toBe(1)
    expect(
      await externalLink.locator('svg[data-icon="arrow-up-right"]').getAttribute('class'),
    ).toContain('inline-block')
    expect(await externalLink.locator('span.sr-only').textContent()).toContain('pestaña nueva')
    await ssr.close()

    const page = await openPage()
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    await goto(page, '/')
    await page.locator('#projects').scrollIntoViewIfNeeded()
    await page.waitForSelector('astro-island[client="visible"]:not([ssr])', { state: 'attached' })

    expect(await page.locator('svg[data-icon]').count()).toBe(totalIcons)
    expect(await page.locator('svg[data-icon="arrow-right"]').count()).toBeGreaterThan(0)
    expect(errors).toEqual([])
    await page.close()
  })

  it('serves review access and panel shells without JavaScript', async () => {
    const page = await openPage({ javaScriptEnabled: false })

    await goto(page, '/resenas/escribir/')
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe(
      'noindex, follow',
    )
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await page.locator('h1').count()).toBe(1)
    expect(await page.locator('h1').textContent()).toContain('Deja tu reseña')
    const google = page.locator('main button[aria-busy]').first()
    expect(await google.isDisabled()).toBe(true)
    expect(await google.textContent()).toContain('Preparando acceso')
    expect(await page.locator('noscript').count()).toBe(1)

    await goto(page, '/resenas/panel/')
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toBe(
      'noindex, follow',
    )
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await page.locator('h1').textContent()).toContain('Tu reseña')
    expect(await page.locator('main').textContent()).toContain('Comprobando sesión')
    expect(await page.locator('noscript').count()).toBe(1)
    await page.close()
  })

  it('serves the public review index without JavaScript and with complete review markup', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/resenas/')
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain(
      'index, follow',
    )
    expect(await page.locator('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://fixture.example.test/resenas/')
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await page.locator('h1').count()).toBe(1)
    expect(await page.locator('h1').textContent()).toContain('Reseñas')
    expect(await page.locator('#reviews-list figure').count()).toBe(1)
    expect(await page.locator('#review-andrea-rivas').count()).toBe(1)
    expect(await page.locator('#reviews-list [data-rating="5"]').count()).toBe(1)
    expect(
      await page.locator('#reviews-list').evaluate((node) => !node.closest('astro-island')),
    ).toBe(true)
    expect(await page.locator('main a[href="/resenas/escribir/"]').count()).toBeGreaterThan(0)
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent()
    expect(jsonLd).toContain('"@type":"Review"')
    expect(jsonLd).toContain('"@type":"AggregateRating"')
    expect(jsonLd).toContain('"ratingValue":5')
    expect(jsonLd).toContain('review-andrea-rivas')

    await goto(page, '/en/reviews/')
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain(
      'index, follow',
    )
    expect(await page.locator('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://fixture.example.test/en/reviews/')
    expect(await page.locator('link[rel="alternate"][hreflang="es"]').getAttribute('href'))
      .toBe('https://fixture.example.test/resenas/')
    expect(await page.locator('#reviews-list figure').count()).toBe(1)
    expect(await page.locator('#review-andrea-rivas blockquote').getAttribute('lang')).toBe('es')
    await page.close()
  })

  it('links review relations to the public review index', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/proyectos/')
    expect(await page.locator('a[href="/resenas/#review-andrea-rivas"]').count()).toBeGreaterThan(0)
    await goto(page, '/en/projects/')
    expect(await page.locator('a[href="/en/reviews/#review-andrea-rivas"]').count()).toBeGreaterThan(0)
    await page.close()
  })

  it('does not ship Firebase to the public home', async () => {
    const page = await openPage()
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await goto(page, '/')
    await page.waitForTimeout(2_000)
    expect(
      requests.some((url) => /firebase|identitytoolkit|firestore\.googleapis/.test(url)),
    ).toBe(false)
    await page.close()
  })

  it('enables the Google control after the review access island hydrates', async () => {
    const page = await openPage()
    await goto(page, '/resenas/escribir/')
    await waitForHydration(page)
    const google = page.getByRole('button', { name: 'Continuar con Google' })
    await expect.poll(() => google.isEnabled()).toBe(true)
    await expect.poll(() => google.getAttribute('aria-busy')).toBe('false')
    await page.close()
  })

  it('redirects an unauthenticated visitor from the panel to the access page', async () => {
    const page = await openPage()
    await goto(page, '/resenas/panel/')
    await waitForHydration(page)
    await page.waitForURL(`${base}/resenas/escribir/`)
    expect(await page.locator('h1').textContent()).toContain('Deja tu reseña')
    await page.close()
  })


  it('keeps the static skills tabs and contact controls keyboard accessible', async () => {
    const page = await openPage()
    await goto(page, '/')
    const tabs = page.locator('#skills [role="tab"]')
    await tabs.nth(1).focus()
    await tabs.nth(1).press('ArrowRight')
    expect(await tabs.nth(2).getAttribute('aria-selected')).toBe('true')
    expect(await tabs.nth(2).getAttribute('data-state')).toBe('active')
    expect(await page.locator('#skills-area-detail').getAttribute('aria-labelledby')).toBe('skills-area-tab-2')
    await tabs.nth(2).press('Home')
    expect(await tabs.nth(0).getAttribute('aria-selected')).toBe('true')
    expect(await page.locator('#skills-area-detail [data-area-detail]:visible').count()).toBe(1)
    expect(
      await page.locator('#skills-area-detail [data-area-detail]:visible').textContent(),
    ).toContain('Cómo se usa el sistema')
    await tabs.nth(0).press('End')
    expect(await tabs.nth(4).getAttribute('aria-selected')).toBe('true')
    expect(
      await page.locator('#skills-area-detail [data-area-detail]:visible').textContent(),
    ).toContain('Cómo se organiza el conjunto')
    expect(await page.locator('#contact button[type="submit"]').isDisabled()).toBe(true)
    await waitForContactHydration(page)
    await expect.poll(() => page.locator('#contact [data-contact-signin]').isEnabled()).toBe(true)
    expect(await page.locator('#contact-subject').isDisabled()).toBe(true)
    const copy = page.locator('[data-copy-email]')
    await copy.click()
    await expect.poll(() => page.locator('[data-copy-status]').textContent()).not.toBe('')
    await page.close()
  })

  it('requires a Google session before enabling the contact form', async () => {
    const page = await openPage()
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await goto(page, '/')
    await waitForContactHydration(page)

    await expect.poll(() => page.locator('#contact [data-contact-signin]').isEnabled()).toBe(true)
    expect(await page.locator('#contact [data-contact-signin]').textContent()).toContain(
      'Continuar con Google',
    )
    expect(await page.locator('#contact-subject').isDisabled()).toBe(true)
    expect(await page.locator('#contact-message').isDisabled()).toBe(true)
    expect(await page.locator('#contact button[type="submit"]').isDisabled()).toBe(true)

    // Flowbite's native controls must retain the dossier palette in either theme
    // without changing the accessibility contract of the authenticated form.
    expect(await page.locator('#contact-subject').getAttribute('required')).not.toBeNull()
    expect(await page.locator('label[for="contact-subject"]').count()).toBe(1)
    for (const theme of ['dark', 'light']) {
      await page.evaluate((value) => { document.documentElement.dataset.theme = value }, theme)
      const colors = await page.locator('#contact-subject').evaluate((input) => {
        const wrapper = input.parentElement!
        const probe = document.createElement('span')
        probe.style.backgroundColor = 'var(--c-sunken)'
        document.body.append(probe)
        const colors = {
          background: getComputedStyle(wrapper).backgroundColor,
          expected: getComputedStyle(probe).backgroundColor,
        }
        probe.remove()
        return colors
      })
      expect(colors.background).toBe(colors.expected)
    }

    expect(
      requests.some((url) => /firestore\.googleapis|emailjs/.test(url)),
    ).toBe(false)
    await page.close()
  })

  it('keeps the article outline and progress as script enhancements to server HTML', async () => {
    const page = await openPage()
    await goto(page, '/blog/fixture-article/')
    expect(await page.locator('astro-island').count()).toBe(0)
    expect(await page.locator('[data-article-toc] a[href="#intro"]').count()).toBeGreaterThan(0)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await expect.poll(() => page.locator('[data-reading-progress]').evaluate((element) => (element as HTMLElement).style.transform)).toMatch(/scaleX\(0\.[1-9]|scaleX\(1\)/)
    await page.close()
  })

  it('moves focus with the keyboard through the skip link and menu control', async () => {
    const page = await openPage({ viewport: { width: 390, height: 844 } })
    await goto(page, '/')
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.className)).toContain('skip-link')
    await page.keyboard.press('Enter')
    expect(await page.evaluate(() => window.location.hash)).toBe('#main')
    const menu = page.locator('header button[aria-controls="mobile-menu"]')
    await menu.focus()
    await menu.press('Enter')
    expect(await menu.getAttribute('aria-expanded')).toBe('true')
    await page.keyboard.press('Escape')
    expect(await menu.getAttribute('aria-expanded')).toBe('false')
    await page.close()
  })

  it('keeps alternate locales, one heading and locale links in the rendered article', async () => {
    const page = await openPage()
    await goto(page, '/en/blog/fixture-article/#intro')
    expect(await page.locator('html').getAttribute('lang')).toBe('en')
    expect(await page.locator('link[rel="alternate"][hreflang="es"]').count()).toBe(1)
    expect(await page.locator('main#main').count()).toBe(1)
    expect(await page.locator('h1').count()).toBe(1)
    expect(await page.getByRole('link', { name: /Work with me/ }).first().getAttribute('href')).toBe('/en/#contact')
    const spanish = page.locator('header [data-locale-link][href="/blog/fixture-article/"]').first()
    await spanish.click()
    await page.waitForURL(`${base}/blog/fixture-article/#intro`)
    expect(await page.locator('html').getAttribute('lang')).toBe('es')
    expect(await page.evaluate(() => window.location.hash)).toBe('#intro')
    await page.close()
  })

  it('keeps English route segments and switches locale between vocabularies', async () => {
    const page = await openPage()
    await goto(page, '/en/projects/')
    expect(await page.locator('html').getAttribute('lang')).toBe('en')
    expect(await page.locator('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://fixture.example.test/en/projects/')
    expect(
      await page.locator('link[rel="alternate"][hreflang="es"]').getAttribute('href'),
    ).toBe('https://fixture.example.test/proyectos/')

    const spanish = page.locator('header [data-locale-link][href="/proyectos/"]').first()
    await spanish.click()
    await page.waitForURL(`${base}/proyectos/`)
    expect(await page.locator('html').getAttribute('lang')).toBe('es')

    await goto(page, '/en/reviews/')
    expect(await page.locator('meta[name="robots"]').getAttribute('content')).toContain(
      'index, follow',
    )
    expect(
      await page.locator('header [data-locale-link][href="/resenas/"]').first().count(),
    ).toBe(1)
    expect(
      await page.locator('link[rel="alternate"][hreflang="es"]').getAttribute('href'),
    ).toBe('https://fixture.example.test/resenas/')
    await page.close()
  })

  it('exposes canonical, social and JSON-LD metadata', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/')
    expect(await page.locator('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://fixture.example.test/')
    expect(await page.locator('meta[property="og:type"]').getAttribute('content'))
      .toBe('website')
    expect(await page.locator('meta[property="og:image"]').getAttribute('content'))
      .toBe('https://fixture.example.test/og-default.png')
    const homeJson = await page.locator('script[type="application/ld+json"]').textContent()
    expect(homeJson).toContain('"@type":"ProfilePage"')

    await goto(page, '/blog/fixture-article/')
    expect(await page.locator('meta[property="og:type"]').getAttribute('content'))
      .toBe('article')
    expect(await page.locator('meta[property="og:image"]').getAttribute('content'))
      .toContain('/images/fixture/cover.png')
    const articleJson = await page.locator('script[type="application/ld+json"]').textContent()
    expect(articleJson).toContain('"@type":"BlogPosting"')
    expect(articleJson).toContain('"@type":"BreadcrumbList"')
    expect(await page.locator('nav[aria-label="Ruta de navegación"]').count()).toBe(1)
    await page.close()
  })

  it('serves a sitemap with lastmod and language alternates', async () => {
    const index = await fetch(`${base}/sitemap-index.xml`)
    expect(index.ok).toBe(true)
    expect(await index.text()).toContain('/sitemap-0.xml')

    const response = await fetch(`${base}/sitemap-0.xml`)
    expect(response.ok).toBe(true)
    const body = await response.text()
    expect(body).toContain('https://fixture.example.test/blog/fixture-article/')
    expect(body).toContain('https://fixture.example.test/blog/solo-es/')
    expect(body).toContain('https://fixture.example.test/en/blog/solo-en/')
    expect(body).not.toContain('https://fixture.example.test/en/blog/solo-es/')
    expect(body).not.toContain('https://fixture.example.test/blog/solo-en/')
    expect(body).toContain('<lastmod>2024-01-02</lastmod>')
    expect(body).toContain('<lastmod>2024-02-02</lastmod>')
    expect(body).toContain('<lastmod>2024-03-02</lastmod>')
    expect(body).toContain('hreflang="x-default"')
    expect(body).toContain('https://fixture.example.test/proyectos/')
    expect(body).toContain('https://fixture.example.test/en/projects/')
    expect(body).not.toContain('https://fixture.example.test/projects/')
    expect(body).toContain('https://fixture.example.test/resenas/')
    expect(body).toContain('https://fixture.example.test/en/reviews/')
    expect(body).toContain('<lastmod>2024-01-01</lastmod>')
    expect(body).toContain('hreflang="x-default"')
  })

  it('keeps each blog index scoped to its locale', async () => {
    const spanish = await fetch(`${base}/blog/solo-es/`)
    expect(spanish.ok).toBe(true)
    expect(await spanish.text()).toContain('Artículo solo en español')

    const english = await fetch(`${base}/en/blog/solo-es/`)
    expect(english.status).toBe(404)
    const englishOnly = await fetch(`${base}/en/blog/solo-en/`)
    expect(englishOnly.ok).toBe(true)
    const spanishFallback = await fetch(`${base}/blog/solo-en/`)
    expect(spanishFallback.status).toBe(404)

    const spanishBody = await (await fetch(`${base}/blog/`)).text()
    expect(spanishBody).toContain('/blog/solo-es/')
    expect(spanishBody).toContain('/blog/fixture-article/')
    expect(spanishBody).not.toContain('/en/blog/solo-en/')
    expect(spanishBody).not.toContain('English only article')

    const englishBody = await (await fetch(`${base}/en/blog/`)).text()
    expect(englishBody).toContain('/en/blog/solo-en/')
    expect(englishBody).toContain('/en/blog/fixture-article/')
    expect(englishBody).not.toContain('/blog/solo-es/')
    expect(englishBody).not.toContain('Artículo solo en español')

    const spanishHome = await (await fetch(`${base}/`)).text()
    expect(spanishHome).not.toContain('/en/blog/solo-en/')
    const englishHome = await (await fetch(`${base}/en/`)).text()
    expect(englishHome).not.toContain('/blog/solo-es/')
  })

  it('renders a single image when theme variants are identical', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    await goto(page, '/blog/fixture-article/')
    expect(await page.locator('img[src="/images/fixture/body.png"]').count()).toBe(1)
    expect(await page.locator('img[src="/images/fixture/cover.png"]').count()).toBe(1)
    await page.close()
  })

  it('keeps internal page links on their trailing-slash canonical form', async () => {
    const page = await openPage({ javaScriptEnabled: false })
    for (const path of ['/', '/blog/fixture-article/']) {
      await goto(page, path)
      const missing = await page.locator('a[href]').evaluateAll((links) =>
        links
          .map((link) => link.getAttribute('href'))
          .filter((href): href is string => {
            if (href === null) return false
            const [pathname] = href.split('#')
            return /^\/(en\/)?(blog|proyectos|projects|resenas|reviews)(\/[^/]+)?$/.test(pathname)
          }),
      )
      expect(missing).toEqual([])
    }
    await page.close()
  })
})

function htmlFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? htmlFiles(target) : target.endsWith('.html') ? [target] : []
  })
}

describe('static HTML contract', () => {
  const distDir = path.resolve('dist')

  it('ships the public home sections and article in the built HTML source', () => {
    const home = readFileSync(path.join(distDir, 'index.html'), 'utf8')
    for (const anchor of [
      'top',
      'about',
      'services',
      'skills',
      'stack',
      'ai',
      'experience',
      'projects',
      'education',
      'certifications',
      'blog',
      'contact',
    ]) {
      expect(home).toContain(`id="${anchor}"`)
    }
    expect(home).toContain('Párrafo de prueba de Sobre mí con')
    expect(home).toContain('data-blog-card')

    const article = readFileSync(path.join(distDir, 'blog/fixture-article/index.html'), 'utf8')
    expect(article).toContain('Artículo de prueba')
    expect(article).toContain('Contenido de la nota.')
    expect(article).toContain('Una cita de prueba.')
  })

  it('never ships client:only or an island without server-rendered HTML on public pages', () => {
    const publicFiles = htmlFiles(distDir).filter(
      (file) => path.relative(distDir, file).split(path.sep)[0] !== 'admin',
    )
    expect(publicFiles.length).toBeGreaterThan(0)
    for (const file of publicFiles) {
      const relative = path.relative(distDir, file)
      const html = readFileSync(file, 'utf8')
      expect(html, relative).not.toContain('client="only"')
      for (const [tag] of html.matchAll(/<astro-island\b(?:[^>"']|"[^"]*"|'[^']*')*>/g)) {
        const attributes = tag.replace(/"[^"]*"|'[^']*'/g, '""')
        expect(attributes, `${relative}: ${tag.slice(0, 120)}`).toMatch(/\sssr(?=[\s>])/)
      }
    }
  })

  it('ships /admin/ as one neutral SPA island inside the Astro wrapper', () => {
    const html = readFileSync(path.join(distDir, 'admin/index.html'), 'utf8')
    const islands = [...html.matchAll(/<astro-island\b(?:[^>"']|"[^"]*"|'[^']*')*>/g)]
    expect(islands).toHaveLength(1)
    const [tag] = islands[0]!
    expect(tag).toContain('component-url="/_astro/AdminIsland.')
    expect(tag).toContain('client="load"')
    expect(tag).toMatch(/\sssr(?=[\s>])/)

    const body = html.slice(html.indexOf('<body'))
    const beforeIsland = body.slice(0, body.indexOf('<astro-island'))
    expect(beforeIsland).not.toMatch(/<(?:header|nav|main|section|footer|article)\b/)
    const afterIsland = body.slice(body.indexOf('</astro-island>') + '</astro-island>'.length)
    expect(afterIsland).not.toMatch(/<(?:header|nav|main|section|footer|article)\b/)
    expect(afterIsland).toContain('<noscript>')
  })
})
