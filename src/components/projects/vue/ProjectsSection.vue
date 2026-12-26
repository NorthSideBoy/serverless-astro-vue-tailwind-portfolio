<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed, ref } from 'vue'
import { RouterLink } from '@/router/astroRouter'
import { usePreferences } from '@/composables/usePreferences'
import { provideTechnologyCatalog, type ReferenceTechnology } from '@/composables/useTechnologyCatalog'
import { useRevealList } from '@/composables/useRevealList'
import { MAX_HOME_CAROUSEL_PROJECTS, type Project } from '@/data/projects'
import type { ExperienceEntry } from '@/data/experience'
import type { Testimonial } from '@/data/testimonials'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import FeaturedProjectView from './FeaturedProjectView.vue'
import ProjectsCarousel from './ProjectsCarousel.vue'

const { copy, locale } = usePreferences()
const props = defineProps<{
  projects: Project[]
  technologies: readonly ReferenceTechnology[]
  experiences: ExperienceEntry[]
  reviews: Testimonial[]
  section: SiteSections['projects']
}>()

provideTechnologyCatalog(() => props.technologies)
const featuredProjects = computed(() =>
  props.projects.filter((project) => project.featured),
)

const otherProjects = computed(() =>
  props.projects
    .filter((project) => !project.featured)
    .slice(0, MAX_HOME_CAROUSEL_PROJECTS),
)

const featuredList = ref<HTMLElement | null>(null)
const { armed: featuredArmed } = useRevealList(featuredList, '[data-featured-project]', {
  threshold: 0.12,
})
</script>

<template>
  <section
    id="projects"
    class="home-feature dot-field dot-field--peak dot-field--echo dot-field--body section-pad relative isolate overflow-hidden border-y border-line bg-page"
    aria-labelledby="projects-title"
  >
    <span class="dot-extra" style="--dot-extra-focus: 0% 50%" aria-hidden="true" />
    <span class="dot-extra" style="--dot-extra-top: 80%; --dot-extra-height: 760px; --dot-field-strength: 62%" aria-hidden="true" />
    <div class="shell relative">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.projects"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="projects-title"
        signal
      />

      <p
        v-if="!projects.length"
        class="type-support border border-line bg-panel/10 p-5 text-muted"
        role="status"
      >
        {{ copy.ui.emptyContent }}
      </p>
      <template v-else>
      <div ref="featuredList">
        <FeaturedProjectView
          v-for="(project, index) in featuredProjects"
          :key="project.id"
          :project="project"
          :experiences="experiences"
          :reviews="reviews"
          :index="index"
          :count="featuredProjects.length"
          :class="{ 'is-armed': featuredArmed[index] }"
        />
      </div>

      <div
        class="mt-16 border-t border-line pt-10 @xl:mt-20"
      >
        <div class="flex flex-col gap-5 @md:flex-row @md:items-end @md:justify-between">
          <div class="min-w-0">
            <div class="flex items-center gap-4">
              <p class="mono-label shrink-0 text-soft">
                {{ section[locale].more.eyebrow }}
              </p>
              <span class="h-px flex-1 bg-line" aria-hidden="true" />
            </div>

            <h3
              id="more-projects-title"
              class="mt-5 font-display text-[26px] font-bold leading-[1.1] tracking-[-0.025em] text-ink @md:text-[30px]"
            >
              {{ section[locale].more.title }}
            </h3>

            <p v-if="section[locale].more.lead.length" class="type-copy-compact mt-3 max-w-[620px] leading-[1.7] text-muted">
              <RichInline :nodes="section[locale].more.lead" :locale="locale" />
            </p>
          </div>

          <RouterLink :to="{ name: 'projects' }" class="btn-ghost w-full shrink-0 @sm:w-auto">
            {{ section[locale].viewAction || copy.projects.viewAll }}
            <UiIcon name="arrow-right" :size="15" />
          </RouterLink>
        </div>

        <ProjectsCarousel
          v-if="otherProjects.length"
          :projects="otherProjects"
          :experiences="experiences"
          :reviews="reviews"
          label-id="more-projects-title"
        />
      </div>
      </template>
    </div>
  </section>
</template>
