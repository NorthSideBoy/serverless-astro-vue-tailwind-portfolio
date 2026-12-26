import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ProjectsIsland from '../src/components/islands/projects/ProjectsIsland.vue'
import TestimonialsContent from '../src/components/islands/home/TestimonialsContent.vue'
import { homeProjectSubset } from '../src/data/projects'
import { loadFixtureContent } from '../src/lib/server/fixtures'
import { projectTechnologies, resolveHomeStackTechnologies } from '../src/lib/server/homeStack'

describe('server-rendered public content', () => {
  it('prints hydrated island content from build props into the initial HTML', async () => {
    const data = loadFixtureContent()
    const projects = homeProjectSubset(data.projects)
    const html = await renderToString(
      createSSRApp(ProjectsIsland, {
        locale: 'es',
        page: 'home',
        path: '/',
        content: {
          projects,
          technologies: projectTechnologies(projects, await resolveHomeStackTechnologies(
            data.technologies.filter(item => !item.customIcon),
          )),
          experiences: data.experience,
          reviews: data.reviews,
          section: data.sections.projects,
        },
      }),
    )

    expect(html).toContain('id="projects"')
    expect(html).toContain('data-tech-extra')
    expect(html).toContain('Custom mark')
    expect(html).toContain('href="https://www.typescriptlang.org/"')
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('Cargando contenido')
    for (const project of projects) {
      expect(html).toContain(project.title.es)
    }
    expect(html.match(/data-featured-project/g)).toHaveLength(
      projects.filter((project) => project.featured).length,
    )
  })

  it('renders five reviews on the home and links the rest to the review index', async () => {
    const data = loadFixtureContent()
    const base = data.reviews[0]!
    const items = Array.from({ length: 6 }, (_, index) => ({
      ...base,
      anchorId: `r-${index}`,
      author: { ...base.author, name: `Reviewer ${index}` },
    }))
    const html = await renderToString(
      createSSRApp(TestimonialsContent, {
        locale: 'es',
        page: 'home',
        path: '/',
        content: {
          items,
          experiences: data.experience,
          projects: data.projects,
          section: data.sections.reviews,
        },
      }),
    )

    expect(html.match(/<figure/g)).toHaveLength(5)
    expect(html).toContain('id="review-r-0"')
    expect(html).not.toContain('id="review-r-5"')
    expect(html).not.toMatch(/<figure[^>]*\bhidden\b/)
    expect(html).toContain('href="/resenas/"')
    expect(html).toContain('Ver todas las reseñas (6)')

    const fiveItems = items.slice(0, 5)
    const fiveHtml = await renderToString(
      createSSRApp(TestimonialsContent, {
        locale: 'es',
        page: 'home',
        path: '/',
        content: {
          items: fiveItems,
          experiences: data.experience,
          projects: data.projects,
          section: data.sections.reviews,
        },
      }),
    )
    expect(fiveHtml.match(/<figure/g)).toHaveLength(5)
    expect(fiveHtml).not.toContain('Ver todas las reseñas')
  })
})
