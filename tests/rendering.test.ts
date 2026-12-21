import { describe, expect, it } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import ProjectsIsland from '../src/components/islands/projects/ProjectsIsland.vue'
import { homeProjectSubset } from '../src/data/projects'
import { loadFixtureContent } from '../src/lib/server/fixtures'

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
          experiences: data.experience,
          reviews: data.reviews,
          section: data.sections.projects,
          loading: false,
          error: null,
        },
      }),
    )

    expect(html).toContain('id="projects"')
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('Cargando contenido')
    for (const project of projects) {
      expect(html).toContain(project.title.es)
    }
    expect(html.match(/data-featured-project/g)).toHaveLength(
      projects.filter((project) => project.featured).length,
    )
  })
})
