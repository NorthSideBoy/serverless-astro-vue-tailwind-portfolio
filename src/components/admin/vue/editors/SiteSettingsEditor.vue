<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

function group(key: string): Record<string, any> {
  if (!props.draft[key] || typeof props.draft[key] !== 'object') props.draft[key] = {}
  return props.draft[key] as Record<string, any>
}

const identity = computed(() => group('identity'))
const contact = computed(() => group('contact'))
const location = computed(() => group('location'))
const author = computed(() => group('author'))
const footer = computed(() => group('footer'))
const seo = computed(() => group('seo'))
const socials = computed<Record<string, any>[]>(() => {
  if (!Array.isArray(contact.value.socials)) contact.value.socials = []
  return contact.value.socials as Record<string, any>[]
})

function addSocial() {
  socials.value.push({ label: '', href: '' })
}

function removeSocial(index: number) {
  socials.value.splice(index, 1)
}

function initialsFromName() {
  author.value.initials = String(author.value.name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0] ?? '')
    .join('')
    .toUpperCase()
}
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Identidad" hint="Se usa en la portada, el header, Sobre mí y los datos estructurados.">
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Nombre profesional" required :error="errorFor('identity.personName')">
          <AdminText :model-value="identity.personName ?? ''" :invalid="Boolean(errorFor('identity.personName'))" @update:model-value="identity.personName = String($event)" />
        </AdminField>
        <AdminField label="Alias" required :error="errorFor('identity.alternateName')">
          <AdminText :model-value="identity.alternateName ?? ''" :invalid="Boolean(errorFor('identity.alternateName'))" @update:model-value="identity.alternateName = String($event)" />
        </AdminField>
      </div>
      <AdminField label="Rol visible" required :error="errorFor('identity.role')" hint="Línea de rol que aparece bajo el nombre en la portada y en Sobre mí.">
        <AdminText :model-value="identity.role ?? ''" :invalid="Boolean(errorFor('identity.role'))" @update:model-value="identity.role = String($event)" />
      </AdminField>
      <AdminField label="Puesto para SEO" required :error="errorFor('identity.jobTitle')" hint="Se usa en el JSON-LD de la persona.">
        <AdminText :model-value="identity.jobTitle ?? ''" :invalid="Boolean(errorFor('identity.jobTitle'))" @update:model-value="identity.jobTitle = String($event)" />
      </AdminField>
      <AdminLocalized
        label="Disponibilidad"
        :model-value="identity.availability ?? { es: '', en: '' }"
        required
        :es-error="errorFor('identity.availability.es')"
        :en-error="errorFor('identity.availability.en')"
        @update:model-value="identity.availability = $event"
      />
    </AdminFormSection>

    <AdminFormSection index="02" title="Contacto y redes" hint="La portada, el pie de página, el formulario y el JSON-LD comparten estos valores.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem]">
        <AdminField label="Correo" required :error="errorFor('contact.email')">
          <AdminText :model-value="contact.email ?? ''" type="email" :invalid="Boolean(errorFor('contact.email'))" @update:model-value="contact.email = String($event)" />
        </AdminField>
        <AdminField label="Teléfono visible" required :error="errorFor('contact.phone')">
          <AdminText :model-value="contact.phone ?? ''" :invalid="Boolean(errorFor('contact.phone'))" @update:model-value="contact.phone = String($event)" />
        </AdminField>
      </div>
      <AdminField label="WhatsApp internacional" required :error="errorFor('contact.whatsapp')" hint="Solo dígitos, por ejemplo 584248887764.">
        <AdminText :model-value="contact.whatsapp ?? ''" :invalid="Boolean(errorFor('contact.whatsapp'))" @update:model-value="contact.whatsapp = String($event)" />
      </AdminField>

      <AdminField label="Redes" required :error="errorFor('contact.socials')" group>
        <div class="space-y-2">
          <div v-for="(social, index) in socials" :key="index" class="grid gap-2 border border-line bg-page/35 p-2 md:grid-cols-[10rem_minmax(0,1fr)_auto]">
            <label class="min-w-0">
              <span class="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Etiqueta</span>
              <input :value="social.label ?? ''" class="admin-control w-full text-[13px]" :class="errorFor(`contact.socials.${index}.label`) ? 'admin-control--invalid' : ''" placeholder="GitHub" @input="social.label = ($event.target as HTMLInputElement).value" />
            </label>
            <label class="min-w-0">
              <span class="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-muted">URL</span>
              <input :value="social.href ?? ''" class="admin-control w-full text-[13px]" :class="errorFor(`contact.socials.${index}.href`) ? 'admin-control--invalid' : ''" placeholder="https://github.com/usuario" @input="social.href = ($event.target as HTMLInputElement).value" />
            </label>
            <button type="button" class="admin-icon-btn self-end" aria-label="Eliminar red" :disabled="socials.length === 1" @click="removeSocial(index)"><UiIcon name="trash" :size="13" /></button>
            <p v-if="errorFor(`contact.socials.${index}.href`)" class="text-[12px] text-danger md:col-span-3">{{ errorFor(`contact.socials.${index}.href`) }}</p>
            <p v-if="errorFor(`contact.socials.${index}.label`)" class="text-[12px] text-danger md:col-span-3">{{ errorFor(`contact.socials.${index}.label`) }}</p>
          </div>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addSocial"><UiIcon name="plus" :size="12" /> Añadir red</button>
        </div>
      </AdminField>
    </AdminFormSection>

    <AdminFormSection index="03" title="Ubicación" hint="Se usa en el pie de página, la disponibilidad de la portada y el JSON-LD.">
      <AdminLocalized
        label="Ubicación visible"
        :model-value="location.label ?? { es: '', en: '' }"
        required
        :es-error="errorFor('location.label.es')"
        :en-error="errorFor('location.label.en')"
        @update:model-value="location.label = $event"
      />
      <div class="grid gap-2 md:grid-cols-3">
        <AdminField label="Ubicación corta" required :error="errorFor('location.short')">
          <AdminText :model-value="location.short ?? ''" :invalid="Boolean(errorFor('location.short'))" @update:model-value="location.short = String($event)" />
        </AdminField>
        <AdminField label="Localidad" required :error="errorFor('location.locality')">
          <AdminText :model-value="location.locality ?? ''" :invalid="Boolean(errorFor('location.locality'))" @update:model-value="location.locality = String($event)" />
        </AdminField>
        <AdminField label="País" required :error="errorFor('location.country')" hint="Código de dos letras, por ejemplo VE.">
          <AdminText :model-value="location.country ?? ''" :maxlength="2" :invalid="Boolean(errorFor('location.country'))" @update:model-value="location.country = String($event).toUpperCase()" />
        </AdminField>
      </div>
      <AdminField label="Zona horaria" required :error="errorFor('location.timezone')">
        <AdminText :model-value="location.timezone ?? ''" :invalid="Boolean(errorFor('location.timezone'))" @update:model-value="location.timezone = String($event)" />
      </AdminField>
    </AdminFormSection>

    <AdminFormSection index="04" title="Autor de artículos" hint="Firma que cierra cada artículo. No aparece en el teaser del blog.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_8rem_10rem]">
        <AdminField label="Nombre" required :error="errorFor('author.name')">
          <AdminText :model-value="author.name ?? ''" :invalid="Boolean(errorFor('author.name'))" @update:model-value="author.name = String($event)" />
        </AdminField>
        <AdminField label="Iniciales" required :error="errorFor('author.initials')">
          <AdminText :model-value="author.initials ?? ''" :maxlength="4" :invalid="Boolean(errorFor('author.initials'))" @update:model-value="author.initials = String($event)" />
        </AdminField>
        <div class="self-end pb-0.5">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm w-full" @click="initialsFromName"><UiIcon name="pencil" :size="12" /> Generar iniciales</button>
        </div>
      </div>
      <AdminLocalized
        label="Nota biográfica"
        :model-value="author.note ?? { es: '', en: '' }"
        multiline
        :rows="4"
        required
        :es-error="errorFor('author.note.es')"
        :en-error="errorFor('author.note.en')"
        @update:model-value="author.note = $event"
      />
    </AdminFormSection>

    <AdminFormSection index="05" title="Pie de página" hint="Lema, edición y copyright que cierran todas las páginas públicas.">
      <AdminLocalized
        label="Lema"
        :model-value="footer.tagline ?? { es: '', en: '' }"
        multiline
        :rows="2"
        required
        :es-error="errorFor('footer.tagline.es')"
        :en-error="errorFor('footer.tagline.en')"
        @update:model-value="footer.tagline = $event"
      />
      <AdminField label="Edición" required :error="errorFor('footer.meta')">
        <AdminText :model-value="footer.meta ?? ''" :invalid="Boolean(errorFor('footer.meta'))" @update:model-value="footer.meta = String($event)" />
      </AdminField>
      <AdminLocalized
        label="Copyright"
        :model-value="footer.copyright ?? { es: '', en: '' }"
        required
        :es-error="errorFor('footer.copyright.es')"
        :en-error="errorFor('footer.copyright.en')"
        @update:model-value="footer.copyright = $event"
      />
    </AdminFormSection>

    <AdminFormSection index="06" title="SEO base" hint="Metadatos por defecto del sitio. Las páginas de Proyectos y Blog tienen sus propios metadatos.">
      <AdminLocalized
        label="Título del sitio"
        :model-value="seo.title ?? { es: '', en: '' }"
        required
        :max="80"
        :es-error="errorFor('seo.title.es')"
        :en-error="errorFor('seo.title.en')"
        @update:model-value="seo.title = $event"
      />
      <AdminLocalized
        label="Descripción del sitio"
        :model-value="seo.description ?? { es: '', en: '' }"
        multiline
        :rows="3"
        required
        :max="160"
        :es-error="errorFor('seo.description.es')"
        :en-error="errorFor('seo.description.en')"
        @update:model-value="seo.description = $event"
      />
      <AdminLocalized
        label="Texto alternativo de la imagen social"
        :model-value="seo.ogImageAlt ?? { es: '', en: '' }"
        required
        :es-error="errorFor('seo.ogImageAlt.es')"
        :en-error="errorFor('seo.ogImageAlt.en')"
        @update:model-value="seo.ogImageAlt = $event"
      />
    </AdminFormSection>
  </div>
</template>
