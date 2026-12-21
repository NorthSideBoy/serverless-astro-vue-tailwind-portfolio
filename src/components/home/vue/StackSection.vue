<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { StackGroup } from '@/data/schemas/stackGroup'
import type { StackTechnology } from '@/data/schemas/technology'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import StackGroupView from './StackGroupView.vue'

const props = defineProps<{
  locale: Locale
  groups: StackGroup[]
  technologies: StackTechnology[]
  section: SiteSections['stack']
}>()
const labels = computed(() => content[props.locale].stack)
const stack = computed(() =>
  props.technologies
    .filter((item) => item.stackGroupId !== null)
    .sort((a, b) => a.order - b.order),
)
const grouped = computed(() =>
  [...props.groups]
    .sort((a, b) => a.order - b.order)
    .map((group) => ({
      ...group,
      items: stack.value.filter((item) => item.stackGroupId === group.id),
    })),
)
</script>
<template>
  <section
    id="stack"
    class="dot-field dot-field--mark dot-field--body relative overflow-hidden section-pad bg-section"
    aria-labelledby="stack-title"
  >
    <span class="dot-extra" style="--dot-extra-focus: 0% 50%" aria-hidden="true" />
    <span class="dot-extra" style="--dot-extra-top: 80%; --dot-extra-height: 560px; --dot-field-strength: 58%" aria-hidden="true" />
    <div class="shell">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.stack"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="stack-title"
      />
      <PlateFrame>
        <div class="p-5 @md:p-8 @xl:p-9">
          <div
            class="flex flex-col gap-4 border-b border-line pb-6 @md:flex-row @md:items-end @md:justify-end @md:gap-12"
          >
            <div
              class="flex flex-wrap items-center gap-x-5 gap-y-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted"
            >
              <span
                >{{ stack.length }}
                {{ labels.technologiesLabel }} ·
                {{ groups.length }}
                {{ labels.areasLabel }}</span
              >
              <span class="inline-flex items-center gap-1.5 text-soft/90"
                ><span
                  class="h-1.5 w-1.5 rounded-full bg-soft"
                  aria-hidden="true"
                />{{ labels.coreLabel }}</span
              >
            </div>
          </div>
          <div class="mt-7 space-y-7 @xl:mt-8 @xl:space-y-8">
            <StackGroupView
              v-for="(group, groupIndex) in grouped"
              :key="group.id"
              :group="group"
              :items="group.items"
              :group-index="groupIndex"
              :locale="locale"
            />
          </div>
        </div>
      </PlateFrame>
    </div>
  </section>
</template>
