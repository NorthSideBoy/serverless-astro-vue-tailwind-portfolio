<script setup lang="ts">
import { computed } from 'vue'
import {
  localizedRequirementDetail,
  optionalLocalizedDetail,
  setLocalizedValue,
  type LocalizedLanguageRule,
} from '@/components/admin/lib/fieldContract'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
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
  hideLabel?: boolean
  requirementDetail?: string
  languages?: LocalizedLanguageRule
  esError?: string
  enError?: string
  groupError?: string
  max?: number
  mono?: boolean
  placeholder?: string
}>(), {
  multiline: false,
  rows: 4,
  hint: '',
  required: false,
  optional: false,
  hideLabel: false,
  requirementDetail: '',
  languages: 'both',
  esError: '',
  enError: '',
  groupError: '',
  max: 0,
  mono: false,
  placeholder: '',
})

const emit = defineEmits<{ 'update:modelValue': [{ es?: string; en?: string }] }>()
const { locale } = useAdminLocale()

const activeValue = computed(() => props.modelValue[locale.value] ?? '')
const activeError = computed(() => locale.value === 'es' ? props.esError : props.enError)
const otherError = computed(() => locale.value === 'es' ? props.enError : props.esError)
const fieldError = computed(() => activeError.value || props.groupError)
const detail = computed(() => {
  if (props.requirementDetail) return props.requirementDetail
  if (props.required) return localizedRequirementDetail(props.languages)
  if (props.optional) return optionalLocalizedDetail(props.languages)
  return ''
})

function setValue(value: string | number) {
  emit('update:modelValue', setLocalizedValue(props.modelValue, locale.value, String(value), props.languages))
}
</script>

<template>
  <AdminField
    :label="label"
    :hint="hint"
    :error="fieldError"
    :required="required"
    :optional="optional"
    :hide-label="hideLabel"
    :requirement-detail="languages === 'one' ? detail : ''"
    :requirement-description="detail"
    :languages="languages"
    group
  >
    <template v-if="max" #meta>
      <span class="ml-auto text-[12px] font-normal tabular-nums text-muted">{{ activeValue.length }}/{{ max }}</span>
    </template>
    <div class="block min-w-0">
      <label class="block min-w-0">
        <span class="sr-only">{{ label }} · {{ languageLabel(locale) }}</span>
        <textarea
          v-if="multiline"
          :rows="rows"
          :value="activeValue"
          :maxlength="max || undefined"
          :aria-invalid="fieldError ? 'true' : undefined"
          class="admin-control w-full"
          :class="[mono ? 'font-mono text-[12px]' : 'text-[13px]', fieldError ? 'admin-control--invalid' : '']"
          @input="setValue(($event.target as HTMLTextAreaElement).value)"
        />
        <AdminText v-else :model-value="activeValue" :placeholder="placeholder" :maxlength="max || undefined" :mono="mono" :invalid="Boolean(fieldError)" @update:model-value="setValue" />
      </label>
      <p v-if="otherError && !fieldError" class="mt-1.5 text-[12px] leading-relaxed text-danger">
        Revisa la versión en {{ locale === 'es' ? 'inglés' : 'español' }}.
      </p>
    </div>
  </AdminField>
</template>
