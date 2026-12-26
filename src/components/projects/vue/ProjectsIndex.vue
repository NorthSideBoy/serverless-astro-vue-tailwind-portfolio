<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
import { provideTechnologyCatalog, type ReferenceTechnology } from '@/composables/useTechnologyCatalog'
import { prefersReducedMotion } from '@/lib/prefersReducedMotion'
import { projectAnchor } from '@/data/anchors'
import type { Project } from '@/data/projects'
import type { ExperienceEntry } from '@/data/experience'
import type { Testimonial } from '@/data/testimonials'
import type { SiteSections } from '@/data/schemas/siteSection'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import ProjectsFilter from './ProjectsFilter.vue'
import ProjectsIndexIntro from './ProjectsIndexIntro.vue'
import ProjectTile from './ProjectTile.vue'

const props = defineProps<{
  index: SiteSections['projects']['es']['index']
  projects: Project[]
  technologies: readonly ReferenceTechnology[]
  experiences: ExperienceEntry[]
  reviews: Testimonial[]
}>()
provideTechnologyCatalog(() => props.technologies)
const { copy, locale } = usePreferences()
const selected = shallowRef<'all' | 'own' | 'collaborations'>('all')
const counts = computed(() => ({
  all: props.projects.length,
  own: props.projects.filter((project) => !project.collaboration).length,
  collaborations: props.projects.filter((project) => project.collaboration)
    .length,
}))

let focusFrame = 0

async function focusDeepLink() {
  const id = window.location.hash.slice(1)
  if (
    !id.startsWith('project-') ||
    !props.projects.some((project) => projectAnchor(project.id) === id)
  )
    return
  selected.value = 'all'
  await nextTick()
  if (focusFrame) cancelAnimationFrame(focusFrame)
  focusFrame = requestAnimationFrame(() => {
    focusFrame = 0
    const target = document.getElementById(id)
    if (!target) return
    target.focus({ preventScroll: true })
    target.scrollIntoView({
      block: 'start',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  })
}
onMounted(() => {
  void focusDeepLink()
  window.addEventListener('hashchange', focusDeepLink)
})
onBeforeUnmount(() => {
  window.removeEventListener('hashchange', focusDeepLink)
  if (focusFrame) cancelAnimationFrame(focusFrame)
})
</script>
<template>
  <main id="main" class="@container">
    <ProjectsIndexIntro :locale="locale" :index="index" />
    <section class="page-content-pad bg-section">
      <div class="shell">
        <ProjectsFilter
          v-model="selected"
          :label="copy.projectsPage.filterLabel"
          :labels="copy.projectsPage.filters"
          :count-label="copy.projectsPage.countLabel"
          :counts="counts"
        />
        <div
          v-if="projects.length"
          id="projects-grid"
          class="mt-8 grid grid-cols-1 items-start gap-4 @sm:grid-cols-2 @lg:grid-cols-3 @xl:gap-5"
        >
          <ProjectTile
            v-for="project in projects"
            :key="project.id"
            :project="project"
            :experiences="experiences"
            :reviews="reviews"
            variant="index"
            :heading-level="2"
            :data-project-kind="
              project.collaboration ? 'collaborations' : 'own'
            "
            data-project-card
            :hidden="
              selected !== 'all' &&
              (project.collaboration ? 'collaborations' : 'own') !== selected
            "
          />
        </div>
        <p
          v-else
          class="type-support mt-10 border border-line p-8 text-center text-muted"
          role="status"
        >
          {{ copy.projectsPage.empty }}
        </p>
      </div>
    </section>
  </main>
</template>
