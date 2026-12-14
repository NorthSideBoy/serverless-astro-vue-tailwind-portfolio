<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { FwbInput } from 'flowbite-vue'
import Datepicker from 'flowbite-datepicker/Datepicker'
import {
  dateToAdminValue,
  formatAdminDateValue,
  parseAdminDate,
  parseAdminDateInput,
  type AdminDatePrecision,
} from '@/components/admin/lib/format'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  modelValue: string | number | null | undefined
  precision?: AdminDatePrecision
  invalid?: boolean
  disabled?: boolean
  nullable?: boolean
  placeholder?: string
  minDate?: Date | string
  maxDate?: Date | string
}>(), {
  precision: 'day',
  invalid: false,
  disabled: false,
  nullable: false,
  placeholder: 'Selecciona una fecha',
  minDate: undefined,
  maxDate: undefined,
})

const emit = defineEmits<{ 'update:modelValue': [value: string | number | null] }>()

const ES_LOCALE = {
  days: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  daysShort: ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'],
  daysMin: ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'],
  months: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
  monthsShort: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
  today: 'Hoy',
  monthsTitle: 'Meses',
  clear: 'Borrar',
  weekStart: 1,
  format: 'dd/mm/yyyy',
  titleFormat: 'MM y',
}
Datepicker.locales.es = ES_LOCALE

const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const open = ref(false)
const pickerId = useId()
let instance: Datepicker | null = null
let syncing = false

const normalized = computed(() => {
  const value = props.modelValue
  if (value === null || value === undefined || value === '') return ''
  if (props.precision === 'year') {
    const year = parseAdminDate(value, 'year')
    return year ? String(year.getFullYear()) : ''
  }
  if (typeof value !== 'string') return ''
  return parseAdminDate(value, props.precision) ? value.trim() : ''
})
const display = computed(() => formatAdminDateValue(normalized.value, props.precision))

function parseForPicker(value: string) {
  return parseAdminDateInput(value, props.precision)?.getTime() ?? Number.NaN
}

function displayForPicker(date: Date) {
  return formatAdminDateValue(dateToAdminValue(date, props.precision), props.precision)
}

function onShow() {
  open.value = true
}

function onHide() {
  open.value = false
}

function onChangeDate() {
  if (syncing || !instance) return
  const date = instance.getDate()
  const next = date
    ? props.precision === 'year'
      ? date.getFullYear()
      : dateToAdminValue(date, props.precision)
    : props.nullable ? null : ''
  if (String(next ?? '') !== normalized.value) emit('update:modelValue', next)
}

function onScroll() {
  if (!instance?.picker?.active) return
  const rect = input.value?.getBoundingClientRect()
  if (!rect) return
  if (rect.bottom < 0 || rect.top > window.innerHeight) instance.hide()
  else instance.picker.place()
}

function openFromWrapper(event: MouseEvent) {
  if (props.disabled || event.target === input.value) return
  input.value?.focus()
}

onMounted(() => {
  input.value = root.value?.querySelector<HTMLInputElement>('input') ?? null
  const element = input.value
  if (!element) return
  element.value = normalized.value
  element.addEventListener('show', onShow)
  element.addEventListener('hide', onHide)
  element.addEventListener('changeDate', onChangeDate)
  instance = new Datepicker(element, {
    language: 'es',
    autohide: true,
    todayBtn: true,
    todayBtnMode: 1,
    todayHighlight: true,
    weekStart: 1,
    showOnClick: true,
    showOnFocus: true,
    ...(props.minDate ? { minDate: props.minDate } : {}),
    ...(props.maxDate ? { maxDate: props.maxDate } : {}),
    format: {
      toValue: parseForPicker,
      toDisplay: displayForPicker,
    },
  })
  const picker = instance.pickerElement
  if (picker) {
    picker.classList.add('admin-datepicker')
    picker.id = pickerId
    picker.setAttribute('role', 'dialog')
    picker.setAttribute('aria-modal', 'false')
    picker.setAttribute('aria-label', 'Calendario')
    picker.querySelector('.prev-btn')?.setAttribute('aria-label', 'Anterior')
    picker.querySelector('.next-btn')?.setAttribute('aria-label', 'Siguiente')
  }
  document.addEventListener('scroll', onScroll, true)
})

onBeforeUnmount(() => {
  const element = input.value
  element?.removeEventListener('show', onShow)
  element?.removeEventListener('hide', onHide)
  element?.removeEventListener('changeDate', onChangeDate)
  document.removeEventListener('scroll', onScroll, true)
  instance?.destroy()
  instance = null
})

watch(normalized, (value) => {
  if (!instance) return
  const current = instance.getDate()
  const currentValue = current ? dateToAdminValue(current, props.precision) : ''
  if (currentValue === value) {
    if (input.value && input.value.value !== display.value) input.value.value = display.value
    return
  }
  syncing = true
  if (!value) {
    instance.setDate({ clear: true, render: false })
  } else {
    const date = parseAdminDate(value, props.precision)
    if (date) instance.setDate(date, { clear: true, render: false })
  }
  syncing = false
}, { flush: 'post' })

defineExpose({
  focus() {
    if (!props.disabled) input.value?.focus()
  },
})
</script>

<template>
  <div ref="root" class="admin-date-field relative w-full" :data-precision="precision" @click="openFromWrapper">
    <FwbInput
      :model-value="display"
      type="text"
      readonly
      inputmode="none"
      autocomplete="off"
      :placeholder="placeholder"
      :disabled="disabled"
      :validation-status="invalid ? 'error' : undefined"
      role="combobox"
      :aria-expanded="open ? 'true' : 'false'"
      :aria-controls="pickerId"
      aria-haspopup="dialog"
      class="admin-flowbite-input admin-date-trigger w-full"
      input-class="admin-date-input"
    >
      <template #suffix>
        <UiIcon name="calendar-days" :size="15" class="text-[color:var(--admin-icon-ink)]" />
      </template>
    </FwbInput>
  </div>
</template>
