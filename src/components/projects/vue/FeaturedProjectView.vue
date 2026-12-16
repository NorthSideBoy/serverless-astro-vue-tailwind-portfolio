<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from '@/router/astroRouter'
import { usePreferences } from '@/composables/usePreferences'
import { projectAnchor } from '@/data/anchors'
import type { Project } from '@/data/projects'
import type { ExperienceEntry } from '@/data/experience'
import type { Testimonial } from '@/data/testimonials'
import { experiencesForProject, reviewsForProject } from '@/data/relations'
import { publicProjectRepositories } from '@/data/projectLinks'
import TechChip from '@/components/ui/vue/TechChip.vue'
import CodeBlock from '@/components/ui/vue/CodeBlock.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import ProjectBadges from './ProjectBadges.vue'
import ProjectMedia from './ProjectMedia.vue'
import ProjectRelations from './ProjectRelations.vue'
import ProjectResources from './ProjectResources.vue'

const props = withDefaults(defineProps<{
  project: Project
  experiences: ExperienceEntry[]
  reviews: Testimonial[]
  index?: number
  count?: number
  standalone?: boolean
}>(), { index: 0, count: 1, standalone: false })

const { copy, locale } = usePreferences()
const repositories = computed(() => publicProjectRepositories(props.project))
const links = computed(() => props.project.links)
const visibleTech = computed(() => props.project.tech.slice(0, 6))
const relatedExperiences = computed(() => experiencesForProject(props.project, props.experiences))
const relatedReviews = computed(() => reviewsForProject(props.project.id, props.reviews))
const metaLine = computed(() =>
  [props.project.meta, props.project.period?.[locale.value]].filter(Boolean).join(' · '))
</script>

<template>
  <article
    :id="projectAnchor(project.id)"
    data-featured-project
    class="featured-project group grid scroll-mt-28 grid-cols-[minmax(0,1fr)] gap-8 @md:items-start @md:gap-8 @lg:gap-12 @xl:gap-16"
    :class="[
      index === 0
        ? '@md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] @lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]'
        : '@md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] @lg:grid-cols-2',
      index > 0 && !standalone ? 'mt-14 border-t border-line pt-14 @md:mt-20 @md:pt-20' : '',
    ]"
  >
    <ProjectMedia
      :media="project.media"
      variant="featured"
      :eager="index === 0"
      :trace="index === 0"
      :class="index % 2 === 1 ? '@md:order-2' : ''"
    />

    <div class="featured-copy min-w-0" :class="index % 2 === 1 ? '@md:order-1' : ''">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <ProjectBadges
          :project="project"
          variant="featured"
          class="featured-copy__badges"
        />
        <span class="font-mono text-[10px] tracking-[0.12em] text-muted" aria-hidden="true">
          {{ String(index + 1).padStart(2, '0') }} / {{ String(count).padStart(2, '0') }}
        </span>
      </div>

      <h3
        class="featured-copy__title mt-4 font-display font-semibold leading-[1.15] tracking-[-0.025em] text-ink"
        :class="index === 0 ? 'text-[26px] @md:text-[34px] @xl:text-[38px]' : 'text-[24px] @md:text-[28px]'"
      >
        {{ project.title[locale] }}
      </h3>

      <p
        v-if="metaLine"
        class="featured-copy__meta mt-3 font-mono text-[10px] uppercase tracking-[0.06em] text-muted"
      >
        {{ metaLine }}
      </p>

      <p
        class="featured-copy__description mt-4 max-w-[64ch] leading-[1.72] text-muted"
        :class="index === 0 ? 'type-copy' : 'type-copy-compact'"
      >
        {{ (project.description ?? project.summary)[locale] }}
      </p>

      <div class="featured-copy__tech mt-4 flex flex-wrap gap-1.5">
        <TechChip v-for="tech in visibleTech" :key="tech">{{ tech }}</TechChip>
        <span
          v-if="project.tech.length > visibleTech.length"
          class="inline-flex items-center rounded-sm border border-line px-2.5 py-1 font-mono text-[10.5px] font-medium uppercase leading-none tracking-[0.08em] text-muted"
        >
          +{{ project.tech.length - visibleTech.length }}
          <span class="sr-only"> : {{ project.tech.slice(6).join(', ') }} </span>
        </span>
      </div>

      <ProjectRelations
        :experiences="relatedExperiences"
        :reviews="relatedReviews"
        class="featured-copy__relations mt-4 border-t border-line pt-3"
      />

      <details
        v-if="project.code"
        class="code-disclosure featured-copy__code mt-4 border border-line bg-panel/10"
      >
        <summary
          class="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-2.5"
        >
          <span
            class="inline-flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em] text-soft"
          >
            <UiIcon name="code" :size="13" class="shrink-0" />
            {{ copy.projects.codeLabel }}
            <span class="sr-only">: {{ project.title[locale] }}</span>
          </span>
          <span
            class="code-disclosure__action inline-flex shrink-0 items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
          >
            <span class="code-disclosure__open-label">{{ copy.projects.viewSnippet }}</span>
            <span class="code-disclosure__close-label">{{ copy.projects.hideSnippet }}</span>
            <UiIcon name="arrow-down" :size="12" class="code-disclosure__chevron" />
          </span>
        </summary>

        <div class="border-t border-line p-3 @md:p-4">
          <CodeBlock
            :code="project.code"
            :label="`${project.title[locale]} — ${copy.projects.codeLabel}`"
            bare
          />
        </div>
      </details>

      <div class="featured-copy__actions mt-4">
        <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
          <RouterLink
            :to="{ name: 'projects', hash: `#${projectAnchor(project.id)}` }"
            :aria-label="`${project.title[locale]} — ${copy.projects.viewProject}`"
            class="type-meta group inline-flex min-h-11 items-center gap-1.5 font-mono uppercase tracking-[0.08em] text-soft transition hover:text-ink"
          >
            {{ copy.projects.viewProject }}
            <UiIcon
              name="arrow-right"
              :size="12"
              class="transition group-hover:translate-x-0.5"
            />
          </RouterLink>

          <span
            v-if="!repositories.length && !links.length && project.visibility === 'private'"
            class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
          >
            {{ copy.projects.privateCode }}
          </span>
        </div>

        <ProjectResources
          v-if="repositories.length || links.length"
          :project="project"
          class="mt-3"
        />
      </div>
    </div>
  </article>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .featured-copy > * {
    transition:
      opacity 460ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 460ms cubic-bezier(0.16, 1, 0.3, 1);
  }
  .featured-copy__title { transition-delay: 55ms; }
  .featured-copy__meta { transition-delay: 100ms; }
  .featured-copy__description { transition-delay: 145ms; }
  .featured-copy__tech { transition-delay: 190ms; }
  .featured-copy__relations { transition-delay: 235ms; }
  .featured-copy__code { transition-delay: 280ms; }
  .featured-copy__actions { transition-delay: 315ms; }
  .featured-project.is-armed .featured-copy > * {
    opacity: 0;
    transform: translate3d(0, 9px, 0);
    transition: none;
  }
}
.code-disclosure > summary::-webkit-details-marker { display: none; }
.code-disclosure__close-label { display: none; }
.code-disclosure[open] .code-disclosure__open-label { display: none; }
.code-disclosure[open] .code-disclosure__close-label { display: inline; }
.code-disclosure__chevron { transition: transform 180ms ease; }
.code-disclosure[open] .code-disclosure__chevron { transform: rotate(180deg); }
@media (prefers-reduced-motion: reduce) {
  .code-disclosure__chevron { transition: none; }
}
</style>
