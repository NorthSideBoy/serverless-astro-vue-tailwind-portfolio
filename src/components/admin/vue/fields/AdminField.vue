<script setup lang="ts">
import { computed, nextTick, onMounted, onUpdated, ref, useId, watch } from 'vue'
import { requirementLabel, resolveFieldRequirement, type FieldRequirement, type LocalizedLanguageRule } from '@/components/admin/lib/fieldContract'
import AdminRequirementBadge from './AdminRequirementBadge.vue'

const props = withDefaults(defineProps<{
  label: string
  hint?: string
  error?: string
  required?: boolean
  group?: boolean
  hideLabel?: boolean
  optional?: boolean
  requirement?: FieldRequirement
  requirementDetail?: string
  requirementDescription?: string
  languages?: LocalizedLanguageRule
}>(), {
  hint: '',
  error: '',
  required: false,
  group: false,
  optional: false,
  requirement: undefined,
  requirementDetail: '',
  requirementDescription: '',
  languages: undefined,
})

const resolvedRequirement = computed(() => resolveFieldRequirement(props))
const root = ref<HTMLElement | null>(null)
const baseId = useId()
const requirementId = `${baseId}-requirement`
const hintId = `${baseId}-hint`
const errorId = `${baseId}-error`
const requirementText = computed(() => {
  if (!resolvedRequirement.value) return ''
  return [requirementLabel(resolvedRequirement.value), props.requirementDescription || props.requirementDetail].filter(Boolean).join(' · ')
})
const describedBy = computed(() => [
  requirementText.value ? requirementId : '',
  props.hint ? hintId : '',
  props.error ? errorId : '',
].filter(Boolean).join(' '))
const addedDescriptions = new WeakMap<HTMLElement, string[]>()
const markedInvalid = new WeakSet<HTMLElement>()

/**
 * Keep the visual field wrapper and the actual form control connected.
 *
 * The wrapper contains controls from shared fields, raw editor inputs and
 * contenteditable rich-text editors. Setting the description ids here covers
 * all of them without every editor having to duplicate the same contract.
 */
function syncA11y() {
  const container = root.value
  if (!container) return
  const nextIds = describedBy.value.split(' ').filter(Boolean)
  const controls = container.querySelectorAll<HTMLElement>('input, select, textarea, [contenteditable="true"], [data-field-action]')
  controls.forEach((control) => {
    if (control.closest('[data-field-root]') !== container || control.closest('dialog')) return

    const previous = addedDescriptions.get(control) ?? []
    const ids = new Set((control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean))
    for (const id of previous) ids.delete(id)
    for (const id of nextIds) ids.add(id)
    if (ids.size) control.setAttribute('aria-describedby', [...ids].join(' '))
    else control.removeAttribute('aria-describedby')
    addedDescriptions.set(control, nextIds)

    if (props.error) {
      control.setAttribute('aria-invalid', 'true')
      markedInvalid.add(control)
    } else if (markedInvalid.has(control)) {
      control.removeAttribute('aria-invalid')
      markedInvalid.delete(control)
    }

    const individual = !props.group || props.languages === 'both' || control.isContentEditable
    if (individual && resolvedRequirement.value === 'required') {
      control.setAttribute('aria-required', 'true')
    } else if (individual && control.getAttribute('aria-required') === 'true') {
      control.removeAttribute('aria-required')
    }
  })
}

onMounted(syncA11y)
onUpdated(syncA11y)
watch(() => [props.hint, props.error, requirementText.value], () => { void nextTick(syncA11y) })
</script>

<template>
  <div
    v-if="!group"
    ref="root"
    class="block min-w-0"
    data-field-root
    :data-invalid="error ? 'true' : undefined"
    :data-field-label="label"
    :data-requirement="resolvedRequirement ?? undefined"
    :data-requirement-detail="requirementDetail || requirementDescription || undefined"
  >
    <label class="block min-w-0">
      <span :class="hideLabel ? 'sr-only' : 'mb-1.5 flex flex-wrap items-baseline gap-x-1 gap-y-1 text-[13px] font-medium text-ink'">
        <span>{{ label }}</span>
        <AdminRequirementBadge
          v-if="resolvedRequirement"
          :requirement="resolvedRequirement"
          :detail="requirementDetail"
        />
        <slot name="meta" />
      </span>
      <slot />
    </label>
    <span v-if="hint" :id="hintId" class="mt-1.5 block text-[12px] leading-relaxed text-muted">{{ hint }}</span>
    <span v-if="error" :id="errorId" class="mt-1.5 block text-[12px] leading-relaxed text-danger">{{ error }}</span>
    <span v-if="requirementText" :id="requirementId" class="sr-only">{{ requirementText }}</span>
  </div>

  <fieldset
    v-else
    ref="root"
    class="block min-w-0 border-0 p-0"
    data-field-root
    :data-invalid="error ? 'true' : undefined"
    :data-field-label="label"
    :data-requirement="resolvedRequirement ?? undefined"
    :data-requirement-detail="requirementDetail || requirementDescription || undefined"
    :data-languages="resolvedRequirement && languages ? languages : undefined"
  >
    <legend :class="hideLabel ? 'sr-only' : 'mb-1.5 flex flex-wrap items-baseline gap-x-1 gap-y-1 text-[13px] font-medium text-ink'">
      <span>{{ label }}</span>
      <AdminRequirementBadge
        v-if="resolvedRequirement"
        :requirement="resolvedRequirement"
        :detail="requirementDetail"
      />
      <slot name="meta" />
    </legend>
    <slot />
    <span v-if="hint" :id="hintId" class="mt-1.5 block text-[12px] leading-relaxed text-muted">{{ hint }}</span>
    <span v-if="error" :id="errorId" class="mt-1.5 block text-[12px] leading-relaxed text-danger">{{ error }}</span>
    <span v-if="requirementText" :id="requirementId" class="sr-only">{{ requirementText }}</span>
  </fieldset>
</template>
