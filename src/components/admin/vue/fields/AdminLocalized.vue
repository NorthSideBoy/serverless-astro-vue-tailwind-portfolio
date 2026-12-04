<script setup lang="ts">
import { computed } from 'vue'
import {
  localizedRequirementDetail,
  optionalLocalizedDetail,
  setLocalizedValue,
  type LocalizedLanguageRule,
} from '@/components/admin/lib/fieldContract'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'

const props = withDefaults(defineProps<{
  label: string
  modelValue: { es?: string; en?: string }
  multiline?: boolean
  rows?: number
  hint?: string
  required?: boolean
  optional?: boolean
  requirementDetail?: string
  languages?: LocalizedLanguageRule
  esError?: string
  enError?: string
  groupError?: string
  max?: number
  mono?: boolean
}>(), {
  multiline: false,
  rows: 4,
  hint: '',
  required: false,
  optional: false,
  requirementDetail: '',
  languages: 'both',
  esError: '',
  enError: '',
  groupError: '',
  max: 0,
  mono: false,
})

const emit = defineEmits<{ 'update:modelValue': [{ es?: string; en?: string }] }>()

const detail = computed(() => {
  if (props.requirementDetail) return props.requirementDetail
  if (props.required) return localizedRequirementDetail(props.languages)
  if (props.optional) return optionalLocalizedDetail(props.languages)
  return ''
})

function setValue(lang: 'es' | 'en', value: string | number) {
  emit('update:modelValue', setLocalizedValue(props.modelValue, lang, String(value), props.languages))
}
</script>

<template>
  <AdminField
    :label="label"
    :hint="hint"
    :error="esError || enError || groupError"
    :required="required"
    :optional="optional"
    :requirement-detail="detail"
    :languages="languages"
    group
  >
    <div class="grid gap-2 md:grid-cols-2">
      <label class="block min-w-0">
        <span class="mb-1 flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">
          <span>Español</span>
          <span v-if="max" class="normal-case tracking-normal">{{ (modelValue.es ?? '').length }}/{{ max }}</span>
        </span>
        <textarea
          v-if="multiline"
          :rows="rows"
          :value="modelValue.es ?? ''"
          :maxlength="max || undefined"
          class="admin-control w-full"
          :class="[mono ? 'font-mono text-[12px]' : 'text-[13px]', esError ? 'admin-control--invalid' : '']"
          @input="setValue('es', ($event.target as HTMLTextAreaElement).value)"
        />
        <AdminText v-else :model-value="modelValue.es ?? ''" :maxlength="max || undefined" :mono="mono" :invalid="Boolean(esError)" @update:model-value="setValue('es', $event)" />
        <span v-if="esError" class="mt-1 block text-[11px] leading-relaxed text-danger">{{ esError }}</span>
      </label>
      <label class="block min-w-0">
        <span class="mb-1 flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">
          <span>Inglés</span>
          <span v-if="max" class="normal-case tracking-normal">{{ (modelValue.en ?? '').length }}/{{ max }}</span>
        </span>
        <textarea
          v-if="multiline"
          :rows="rows"
          :value="modelValue.en ?? ''"
          :maxlength="max || undefined"
          class="admin-control w-full"
          :class="[mono ? 'font-mono text-[12px]' : 'text-[13px]', enError ? 'admin-control--invalid' : '']"
          @input="setValue('en', ($event.target as HTMLTextAreaElement).value)"
        />
        <AdminText v-else :model-value="modelValue.en ?? ''" :maxlength="max || undefined" :mono="mono" :invalid="Boolean(enError)" @update:model-value="setValue('en', $event)" />
        <span v-if="enError" class="mt-1 block text-[11px] leading-relaxed text-danger">{{ enError }}</span>
      </label>
    </div>
  </AdminField>
</template>
