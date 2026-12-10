<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { previewTestimonial } from '@/components/admin/lib/preview'
import { asRecord, asString, localized } from '@/components/admin/lib/shared'
import ReviewCard from '@/components/reviews/vue/ReviewCard.vue'

const props = defineProps<{ data: Record<string, any>; locale: Locale; id: string }>()
const store = useAdminStore()
const testimonial = computed(() => previewTestimonial(props.data, props.id))

const experiences = computed(() => (Array.isArray(props.data.experienceIds) ? props.data.experienceIds : []).flatMap((id: string) => {
  const row = store.experiencesById.value.get(id)
  if (!row) return []
  const data = asRecord(row.data)
  return [{ id, slug: asString(data.slug) || id, org: asString(data.org) || id, role: asString(data.role) }]
}))

const projects = computed(() => (Array.isArray(props.data.projectIds) ? props.data.projectIds : []).flatMap((id: string) => {
  const row = store.projectsById.value.get(id)
  if (!row) return []
  const data = asRecord(row.data)
  const title = localized(data.title)
  const context = localized(data.context)
  const slug = asString(data.slug) || id
  return [{ id, slug, title: { es: title.es || title.en || slug, en: title.en || title.es || slug }, context }]
}))
</script>

<template>
  <div class="bg-page">
    <div class="border-b border-line px-5 py-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Testimonio público · {{ locale.toUpperCase() }}</p>
    </div>
    <div class="p-4 md:p-5">
      <ReviewCard :review="testimonial" :experiences="experiences" :projects="projects" preview />
    </div>
  </div>
</template>
