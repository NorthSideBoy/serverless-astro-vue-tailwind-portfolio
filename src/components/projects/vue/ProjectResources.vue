<script setup lang="ts">
import { computed } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
import { publicProjectRepositories } from '@/data/projectLinks'
import type { Project } from '@/data/projects'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  project: Project
}>()

const { copy, locale } = usePreferences()

const links = computed(() => props.project.links)
const repositories = computed(() => publicProjectRepositories(props.project))
const hasResources = computed(() => links.value.length > 0 || repositories.value.length > 0)
</script>

<template>
  <div v-if="hasResources" class="flex min-w-0 flex-col gap-3.5" data-project-resources>
    <div v-if="links.length" class="min-w-0" data-project-resource-group="links">
      <p class="font-mono text-[10px] font-medium uppercase leading-none tracking-[0.1em] text-muted">
        {{ copy.projects.linksLabel }}
      </p>
      <ul class="mt-2 flex flex-wrap items-center gap-x-5 gap-y-0">
        <li v-for="(link, linkIndex) in links" :key="`${linkIndex}-${link.href}`" class="min-w-0">
          <a
            :href="link.href"
            target="_blank"
            rel="noreferrer"
            data-project-link
            class="type-meta group inline-flex min-h-11 max-w-full items-center gap-1.5 font-mono uppercase tracking-[0.08em] text-soft transition hover:text-ink"
          >
            <span class="min-w-0 break-words">{{ link.label[locale] }}</span>
            <UiIcon
              name="arrow-up-right"
              :size="12"
              class="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
            <span class="sr-only"> ({{ copy.ui.opensInNewTab }})</span>
          </a>
        </li>
      </ul>
    </div>

    <div v-if="repositories.length" class="min-w-0" data-project-resource-group="repositories">
      <p class="font-mono text-[10px] font-medium uppercase leading-none tracking-[0.1em] text-muted">
        {{ copy.projects.repositoriesLabel }}
      </p>
      <ul class="mt-2 flex min-w-0 flex-wrap gap-2">
        <li v-for="repo in repositories" :key="repo.href" class="min-w-0 max-w-full">
          <a
            :href="repo.href"
            target="_blank"
            rel="noreferrer"
            :title="repo.name"
            data-project-repository
            class="inline-flex min-h-10 max-w-full items-center gap-2 rounded-sm border border-line bg-panel/15 px-2.5 py-1.5 font-mono text-[11px] font-medium leading-none tracking-[0.01em] text-muted transition hover:border-soft/55 hover:bg-panel/30 hover:text-soft"
          >
            <UiIcon name="github" :size="13" class="shrink-0" />
            <span class="min-w-0 truncate">{{ repo.name }}</span>
            <span class="sr-only"> ({{ copy.ui.opensInNewTab }})</span>
          </a>
        </li>
      </ul>
    </div>
  </div>
</template>
