<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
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
  sections: SiteSections
  projects: Project[]
  experiences: ExperienceEntry[]
  reviews: Testimonial[]
}>()
const { copy, locale } = usePreferences()
const selected = shallowRef<'all' | 'own' | 'collaborations'>('all')
const counts = computed(() => ({
  all: props.projects.length,
  own: props.projects.filter((project) => !project.collaboration).length,
  collaborations: props.projects.filter((project) => project.collaboration)
    .length,
}))

async function focusDeepLink() {
  const id = window.location.hash.slice(1)
  if (
    !id.startsWith('project-') ||
    !props.projects.some((project) => projectAnchor(project.id) === id)
  )
    return
  selected.value = 'all'
  await nextTick()
  requestAnimationFrame(() =>
    document.getElementById(id)?.focus({ preventScroll: true }),
  )
}
onMounted(() => {
  void focusDeepLink()
  window.addEventListener('hashchange', focusDeepLink)
})
onBeforeUnmount(() => window.removeEventListener('hashchange', focusDeepLink))
</script>
<template>
  <main id="main" class="@container">
    <ProjectsIndexIntro :locale="locale" :index="props.sections.projects[locale].index" />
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
          class="mt-8 grid items-start gap-4 @sm:grid-cols-2 @lg:grid-cols-3 @xl:gap-5"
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
