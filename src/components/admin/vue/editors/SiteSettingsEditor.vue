<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import AdminFormSection from './AdminFormSection.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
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
  <div>
    <AdminSectionLinks :sections="{ identity: 'Identidad', contact: 'Contacto', location: 'Ubicación', author: 'Autor', footer: 'Pie de página', seo: 'SEO' }" />
    <AdminFormSection id="identity" tabindex="-1" title="Identidad">
      <div class="admin-pair">
        <AdminField label="Nombre profesional" required :error="errorFor('identity.personName')">
          <AdminText :model-value="identity.personName ?? ''" :invalid="Boolean(errorFor('identity.personName'))" @update:model-value="identity.personName = String($event)" />
        </AdminField>
        <AdminField label="Alias" required :error="errorFor('identity.alternateName')">
          <AdminText :model-value="identity.alternateName ?? ''" :invalid="Boolean(errorFor('identity.alternateName'))" @update:model-value="identity.alternateName = String($event)" />
        </AdminField>
      </div>
      <AdminField label="Cargo en la portada" required :error="errorFor('identity.role')">
        <AdminText :model-value="identity.role ?? ''" :invalid="Boolean(errorFor('identity.role'))" @update:model-value="identity.role = String($event)" />
      </AdminField>
      <AdminField label="Cargo para buscadores" required :error="errorFor('identity.jobTitle')">
        <AdminText :model-value="identity.jobTitle ?? ''" :invalid="Boolean(errorFor('identity.jobTitle'))" @update:model-value="identity.jobTitle = String($event)" />
      </AdminField>
      <AdminLocalized
        label="Disponibilidad"
        hint="También aparece abreviada en la placa de Portada."
        :model-value="identity.availability ?? { es: '', en: '' }"
        required
        :es-error="errorFor('identity.availability.es')"
        :en-error="errorFor('identity.availability.en')"
        @update:model-value="identity.availability = $event"
      />
      <AdminField label="Año de inicio profesional" optional hint="Por defecto: 2022. Se muestra en Portada y Sobre mí." :error="errorFor('identity.since')">
        <AdminText :model-value="identity.since" inputmode="numeric" :maxlength="4" placeholder="2022…" @update:model-value="v => { if (v) identity.since = String(v); else delete identity.since }" />
      </AdminField>
      <AdminLocalized label="Idiomas de la placa" optional hint="Por defecto: Español / Inglés. Personaliza ambas traducciones."
        :model-value="identity.languages ?? {}" :es-error="errorFor('identity.languages.es')" :en-error="errorFor('identity.languages.en')"
        @update:model-value="v => { if (v.es || v.en) identity.languages = { es: '', en: '', ...v }; else delete identity.languages }" />
    </AdminFormSection>

    <AdminFormSection id="contact" tabindex="-1" title="Contacto y redes">
      <AdminField class="admin-field-medium" label="Correo" required :error="errorFor('contact.email')">
        <AdminText :model-value="contact.email ?? ''" type="email" inputmode="email" :invalid="Boolean(errorFor('contact.email'))" @update:model-value="contact.email = String($event)" />
      </AdminField>
      <div class="admin-pair max-w-xl">
        <AdminField label="Teléfono visible" required :error="errorFor('contact.phone')">
          <AdminText :model-value="contact.phone ?? ''" :invalid="Boolean(errorFor('contact.phone'))" @update:model-value="contact.phone = String($event)" />
        </AdminField>
        <AdminField label="WhatsApp" required :error="errorFor('contact.whatsapp')" hint="Solo números, incluido el código de país.">
          <AdminText inputmode="numeric" :model-value="contact.whatsapp ?? ''" :invalid="Boolean(errorFor('contact.whatsapp'))" @update:model-value="contact.whatsapp = String($event)" />
        </AdminField>
      </div>

      <AdminField label="Redes" required :error="errorFor('contact.socials')" group>
        <div class="space-y-2">
          <div v-for="(social, index) in socials" :key="index" class="admin-social admin-subpanel p-3">
            <AdminField label="Red" required :error="errorFor(`contact.socials.${index}.label`)">
              <input :value="social.label ?? ''" class="admin-control w-full text-[13px]" :class="errorFor(`contact.socials.${index}.label`) ? 'admin-control--invalid' : ''" placeholder="GitHub" @input="social.label = ($event.target as HTMLInputElement).value" />
            </AdminField>
            <AdminField label="URL" required :error="errorFor(`contact.socials.${index}.href`)">
              <input :value="social.href ?? ''" class="admin-control w-full text-[13px]" :class="errorFor(`contact.socials.${index}.href`) ? 'admin-control--invalid' : ''" placeholder="https://github.com/usuario" @input="social.href = ($event.target as HTMLInputElement).value" />
            </AdminField>
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm admin-social__remove self-end justify-self-end" :aria-label="`Eliminar red ${social.label || index + 1}`" :disabled="socials.length === 1" @click="removeSocial(index)"><UiIcon name="trash" :size="13" /> Quitar</button>
          </div>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addSocial"><UiIcon name="plus" :size="12" /> Añadir red</button>
        </div>
      </AdminField>
    </AdminFormSection>

    <AdminFormSection id="location" tabindex="-1" title="Ubicación">
      <div class="admin-pair">
        <AdminLocalized
          label="Ubicación visible"
          :model-value="location.label ?? { es: '', en: '' }"
          required
          :es-error="errorFor('location.label.es')"
          :en-error="errorFor('location.label.en')"
          @update:model-value="location.label = $event"
        />
        <AdminField label="Ubicación corta" required :error="errorFor('location.short')">
          <AdminText :model-value="location.short ?? ''" :invalid="Boolean(errorFor('location.short'))" @update:model-value="location.short = String($event)" />
        </AdminField>
      </div>
      <div class="admin-inline-fields">
        <AdminField class="flex-1 basis-48" label="Localidad" required :error="errorFor('location.locality')">
          <AdminText :model-value="location.locality ?? ''" :invalid="Boolean(errorFor('location.locality'))" @update:model-value="location.locality = String($event)" />
        </AdminField>
        <AdminField class="admin-field-short" label="Código de país" required :error="errorFor('location.country')">
          <AdminText :model-value="location.country ?? ''" placeholder="VE" :maxlength="2" :invalid="Boolean(errorFor('location.country'))" @update:model-value="location.country = String($event).toUpperCase()" />
        </AdminField>
        <AdminField class="min-w-0 flex-1 basis-56" label="Zona horaria" required :error="errorFor('location.timezone')">
          <AdminText :model-value="location.timezone ?? ''" :invalid="Boolean(errorFor('location.timezone'))" @update:model-value="location.timezone = String($event)" />
        </AdminField>
      </div>
    </AdminFormSection>

    <AdminFormSection id="author" tabindex="-1" title="Autor de artículos">
      <div class="admin-inline-fields">
        <AdminField class="flex-1 basis-56" label="Nombre" required :error="errorFor('author.name')">
          <AdminText :model-value="author.name ?? ''" :invalid="Boolean(errorFor('author.name'))" @update:model-value="author.name = String($event)" />
        </AdminField>
        <AdminField class="admin-field-short" label="Iniciales" required :error="errorFor('author.initials')">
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

    <AdminFormSection id="footer" tabindex="-1" title="Pie de página">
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
      <AdminField class="admin-field-select" label="Edición" required :error="errorFor('footer.meta')">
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

    <AdminFormSection id="seo" tabindex="-1" title="SEO del sitio" hint="Proyectos y Blog tienen sus propios metadatos.">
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
