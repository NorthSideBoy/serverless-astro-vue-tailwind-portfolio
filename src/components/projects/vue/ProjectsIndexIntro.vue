<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import { sectionSeals } from '@/data/sections/presentation'
import SectionIndexIntro from '@/components/ui/vue/SectionIndexIntro.vue'

const props = defineProps<{
  locale: Locale
  index: SiteSections['projects']['es']['index']
}>()
const copy = computed(() => content[props.locale])
</script>

<template>
  <SectionIndexIntro
    :locale="locale"
    :index="index"
    :seal="sectionSeals.projects"
    :back-label="copy.projectsPage.back"
    texture
  />
</template>
