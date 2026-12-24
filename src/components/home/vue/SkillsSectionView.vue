<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { sectionSeals, selectedIndex } from '@/data/sections/presentation'
import { content, type Locale } from '@/data/content'
import { practiceIcons, type SiteSections } from '@/data/schemas/siteSection'
import { toHref } from '@/router/astroRouter'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'

const props = defineProps<{ locale: Locale; section: SiteSections['skills'] }>()
const labels = computed(() => content[props.locale].skills)
const copy = computed(() => props.section[props.locale])
const projectsHref = computed(() => toHref({ name: 'home', hash: '#projects' }, props.locale, ''))
const initialArea = computed(() => selectedIndex(copy.value.areas, 2))
const selectedArea = ref(initialArea.value)
watch([initialArea, () => copy.value.areas.length, () => props.locale], () => { selectedArea.value = initialArea.value })

// The static page binds its own keyboard handler. Vue owns this in the CMS preview.
function onAreaKey(event: KeyboardEvent) {
  const count = copy.value.areas.length
  const focused = (event.target as HTMLElement).closest<HTMLElement>('[data-area-tab]')
  const index = Number(focused?.dataset.areaTab ?? selectedArea.value)
  const next: Record<string, number> = {
    ArrowRight: (index + 1) % count, ArrowDown: (index + 1) % count,
    ArrowLeft: (index + count - 1) % count, ArrowUp: (index + count - 1) % count,
    Home: 0, End: count - 1,
  }
  const target = next[event.key]
  if (target === undefined) return
  event.preventDefault()
  selectedArea.value = target
  ;(event.currentTarget as HTMLElement).querySelector<HTMLElement>(`[data-area-tab="${target}"]`)?.focus()
}
const areaColors = ['var(--c-layer-4)', 'var(--c-layer-3)', 'var(--c-layer-2)', 'var(--c-layer-1)', 'var(--c-soft)']
const areaColor = (index: number) => ({ color: areaColors[index] })
</script>

<template>
  <section id="skills" class="dot-field dot-field--body relative overflow-hidden section-pad border-y border-line bg-page" aria-labelledby="skills-title">
    <span class="dot-extra" aria-hidden="true" />
    <span class="dot-extra" style="--dot-extra-top: 78%; --dot-extra-focus: 0% 50%; --dot-extra-height: 640px; --dot-field-strength: 60%;" aria-hidden="true" />
    <div class="shell">
      <SectionHeader :locale="locale" :seal="sectionSeals.skills" :eyebrow="copy.eyebrow" :title="copy.title" :lead="copy.lead" title-id="skills-title" signal />

      <PlateFrame>
        <div>
          <div class="flex items-baseline justify-between gap-6 border-b border-line px-5 py-3.5 @md:px-6">
            <h3 id="skills-areas-title" class="mono-label text-soft">{{ copy.areasTitle || labels.areasLabel }}</h3>
            <p id="skills-areas-keys" class="sr-only">{{ labels.areasKeys }}</p>
          </div>

          <div
            class="architecture-flow"
            :style="{ '--area-count': copy.areas.length }"
            @keydown="onAreaKey"
            role="tablist"
            aria-labelledby="skills-areas-title"
            aria-describedby="skills-areas-keys"
            aria-orientation="horizontal"
            data-areas-flow
          >
            <button
              v-for="(area, index) in copy.areas"
              :key="index"
              type="button"
              role="tab"
              :id="`skills-area-tab-${index}`"
              :aria-selected="index === selectedArea"
              aria-controls="skills-area-detail"
              :tabindex="index === selectedArea ? 0 : -1"
              :data-area-tab="index"
              :data-state="index === selectedArea ? 'active' : 'idle'"
              class="architecture-stage"
              @click="selectedArea = index"
            >
              <span class="stage-node" aria-hidden="true" />
              <span class="stage-index">{{ String(index + 1).padStart(2, '0') }}</span>
              <span class="stage-label">{{ area.label }}</span>
              <span v-if="area.detail" class="stage-detail">{{ area.detail }}</span>
            </button>
          </div>

          <div
            id="skills-area-detail"
            role="tabpanel"
            tabindex="0"
            :aria-labelledby="`skills-area-tab-${selectedArea}`"
            class="architecture-detail"
            data-area-panel
          >
            <div
              v-for="(area, index) in copy.areas"
              :key="index"
              :data-area-detail="index"
              :hidden="index !== selectedArea"
              class="detail-body"
            >
              <div class="p-5 @md:p-7 @xl:p-8">
                <div class="grid gap-4 @md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] @md:gap-10 @xl:gap-14">
                  <div class="min-w-0">
                    <p class="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.12em]" :style="areaColor(index)">
                      {{ String(index + 1).padStart(2, '0') }} · {{ labels.areasAction }}
                    </p>
                    <h4 class="mt-3 max-w-[30ch] font-display text-[19px] font-semibold leading-[1.18] tracking-[-0.02em] text-ink @md:text-[22px] @xl:text-[24px]">{{ area.decision }}</h4>
                  </div>
                  <p class="type-copy-compact min-w-0 max-w-[64ch] leading-[1.7] text-muted @md:pr-2"><RichInline :nodes="area.what" :locale="locale" /></p>
                </div>
              </div>
            </div>
          </div>

          <div v-if="copy.practices.length" class="border-t border-line">
            <div class="px-5 py-3.5 @md:px-6">
              <h3 id="skills-practices-title" class="mono-label text-soft">{{ copy.practicesTitle || labels.practicesLabel }}</h3>
            </div>
            <div class="grid gap-px border-t border-line bg-line" :class="copy.practices.length === 4 ? '@sm:grid-cols-2 @xl:grid-cols-4' : copy.practices.length === 3 ? '@sm:grid-cols-3' : copy.practices.length === 2 ? '@sm:grid-cols-2' : ''">
              <div v-for="(practice, index) in copy.practices" :key="index" class="bg-page p-4 @md:p-5">
                <div class="flex items-center gap-2.5">
                  <UiIcon :name="practice.icon ?? practiceIcons[index] ?? 'layers'" :size="15" class="text-icon" />
                  <h4 class="font-mono text-[10px] uppercase leading-[1.4] tracking-[0.1em] text-soft">{{ practice.label }}</h4>
                </div>
                <p class="type-support mt-2.5 leading-[1.6] text-muted"><RichInline :nodes="practice.what" :locale="locale" /></p>
              </div>
            </div>
          </div>
        </div>
      </PlateFrame>

      <div class="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-7 @md:mt-10 @md:pt-8">
        <a :href="toHref({ name: 'home', hash: '#ai' }, locale, '')" class="type-support inline-flex min-h-11 items-center text-soft underline underline-offset-4">{{ labels.aiAction }}</a>
        <a :href="projectsHref" class="btn-ghost group w-full shrink-0 @sm:w-auto">{{ copy.projectsAction || labels.closeAction }} <UiIcon name="arrow-right" :size="15" class="transition group-hover:translate-x-0.5" /></a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.architecture-flow {
  --node-offset: 22px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1px;
  background-color: var(--c-line);
}
.architecture-stage {
  position: relative;
  display: block;
  min-width: 0;
  padding: 14px 16px;
  text-align: left;
  cursor: pointer;
  background-color: var(--c-page);
  transition: background-color 180ms ease;
}
.architecture-stage:hover { background-color: color-mix(in srgb, var(--c-panel) 26%, transparent); }
.architecture-stage[data-state='active'] { background-color: color-mix(in srgb, var(--c-panel) 36%, transparent); }
.architecture-stage:focus-visible { outline-offset: -3px; }
.stage-node { display: none; }
.stage-index { display: block; font-family: var(--font-mono); font-size: 10px; line-height: 1.4; letter-spacing: 0.12em; color: var(--c-muted); transition: color 180ms ease; }
.stage-index:empty { display: none; }
.stage-label { display: block; margin-top: 8px; font-family: var(--font-display); font-size: 14px; font-weight: 600; line-height: 1.15; letter-spacing: 0.03em; text-transform: uppercase; color: var(--c-muted); transition: color 180ms ease; }
.stage-detail { display: block; margin-top: 5px; font-family: var(--font-mono); font-size: 10px; line-height: 1.45; letter-spacing: 0.06em; text-transform: uppercase; color: var(--c-muted); }
.architecture-stage[data-state='active'] .stage-index { color: var(--c-soft); }
.architecture-stage[data-state='active'] .stage-label { color: var(--c-ink); }
.architecture-detail { background-color: var(--c-page); }
.detail-body[hidden] { display: none; }
.detail-body:not([hidden]) { animation: detail-enter 260ms cubic-bezier(0.16, 1, 0.3, 1) both; }
@keyframes detail-enter { from { opacity: 0; transform: translate3d(0, 5px, 0); } to { opacity: 1; transform: none; } }
@container (min-width: 62rem) {
  .architecture-flow { grid-template-columns: repeat(var(--area-count, 5), minmax(0, 1fr)); gap: 0; background-color: transparent; }
  .architecture-stage { padding: 52px 18px 22px; border-right: 1px solid var(--c-line); }
  .architecture-stage:last-child { border-right: 0; }
  .architecture-stage::before { content: ''; position: absolute; top: 32px; left: 0; right: 0; height: 1px; background-color: var(--c-line); }
  .stage-node { display: block; position: absolute; top: 28px; left: calc(var(--node-offset) - 4px); width: 9px; height: 9px; border: 1px solid var(--c-line-strong); background-color: var(--c-page); transition: background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease; }
  .architecture-stage[data-state='active'] .stage-node { border-color: var(--c-soft); background-color: var(--c-soft); box-shadow: 0 0 0 4px color-mix(in srgb, var(--c-soft) 16%, transparent); }
  .stage-label { font-size: 15px; }
  .architecture-detail { min-height: 148px; }
}
@container (min-width: 78rem) {
  .architecture-stage { padding: 56px 24px 24px; }
  .architecture-stage::before { top: 34px; }
  .stage-node { top: 30px; }
  .stage-label { font-size: 16px; }
}
@media (prefers-reduced-motion: reduce) {
  .architecture-stage, .architecture-stage::before, .stage-index, .stage-label, .stage-node, .detail-body:not([hidden]) { transition: none; animation: none !important; }
}
</style>
