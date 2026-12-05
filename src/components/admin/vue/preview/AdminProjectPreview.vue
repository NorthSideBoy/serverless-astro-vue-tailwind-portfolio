<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { projectMediaIssue } from '@/components/admin/lib/mediaDraft'
import { previewExperiences, previewProject, previewTestimonial } from '@/components/admin/lib/preview'
import ProjectTile from '@/components/projects/vue/ProjectTile.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ data: Record<string, any>; locale: Locale }>()
const store = useAdminStore()
const project = computed(() => previewProject(props.data, store.technologyName))
const mediaIssue = computed(() => projectMediaIssue(props.data.media))
const experiences = computed(() => previewExperiences(store.records.experience))
const reviews = computed(() => store.records.reviews
  .filter((row) => (row.data as Record<string, unknown>).approved === true)
  .map((row) => previewTestimonial(row.data, row.id)))
</script>

<template>
  <div class="bg-page">
    <div class="border-b border-line px-5 py-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Ficha pública · {{ locale.toUpperCase() }}</p>
      <p class="mt-1 text-[11.5px] leading-relaxed text-muted">Así se ve la tarjeta del proyecto. Los enlaces no funcionan aquí.</p>
    </div>
    <div class="p-4 md:p-5">
      <div class="mx-auto max-w-xl">
        <div v-if="mediaIssue" class="mb-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger" role="alert" data-preview-media-issue>
          <p class="flex items-start gap-2">
            <UiIcon name="circle-exclamation-point" :size="14" class="mt-0.5 shrink-0" />
            <span>{{ mediaIssue }} La vista previa usa un marcador; no representa el medio guardado.</span>
          </p>
        </div>
        <ProjectTile :project="project" :experiences="experiences" :reviews="reviews" variant="preview" :heading-level="3" />
      </div>
      <div class="mx-auto mt-4 grid max-w-xl gap-2 border border-line bg-panel/15 p-3">
        <div class="flex items-center justify-between gap-2">
          <span class="admin-section-label">Enlaces</span>
          <span class="font-mono text-[10px] text-muted">{{ project.links.length }}</span>
        </div>
        <p v-for="(link, index) in project.links" :key="index" class="flex items-center gap-2 text-[11.5px] text-muted">
          <UiIcon name="link" :size="12" /> {{ link.label[locale] || link.href }}
        </p>
        <p v-if="!project.links.length" class="text-[11.5px] text-muted">Sin enlaces públicos.</p>
      </div>
      <div class="mx-auto mt-2 grid max-w-xl gap-2 border border-line bg-panel/15 p-3">
        <span class="admin-section-label">Stack</span>
        <p class="text-[11.5px] leading-relaxed text-muted">{{ project.tech.length ? project.tech.join(' · ') : 'Sin tecnologías.' }}</p>
      </div>
    </div>
  </div>
</template>
