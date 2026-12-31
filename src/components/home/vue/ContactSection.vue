<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
import { useRevealCycle } from '@/composables/useRevealCycle'
import type { SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { IconName } from '@/components/ui/icon-names'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import ContactForm from '@/components/home/vue/ContactForm.vue'
import coreDark from '@/assets/images/core_dark.png?url'
import coreLight from '@/assets/images/core_light.png?url'

const props = defineProps<{
  section: SiteSections['contact']
  settings: SiteSettings
}>()
const { copy, locale } = usePreferences()
const form = computed(() => copy.value.contact.form)
const ui = computed(() => copy.value.ui)
const contact = computed(() => props.section[locale.value])
const email = computed(() => props.settings.contact.email)
const phone = computed(() => props.settings.contact.phone)
const whatsapp = computed(() => props.settings.contact.whatsapp)
function socialKind(href: string): 'github' | 'whatsapp' | 'link' {
  try {
    const host = new URL(href).hostname.toLowerCase()
    if (host === 'github.com' || host.endsWith('.github.com')) return 'github'
    if (host === 'wa.me' || host.endsWith('whatsapp.com')) return 'whatsapp'
  } catch {
    // Invalid URLs are still rendered as generic links; validation flags them in the CMS.
  }
  return 'link'
}
const socials = computed(() => props.settings.contact.socials.filter(
  (social) => socialKind(social.href) !== 'whatsapp',
))
const emailAria = computed(() => `${ui.value.writeEmailPrefix} ${email.value}`)
const whatsappAria = computed(() => `${ui.value.whatsappMessagePrefix} ${phone.value}`)
const whatsappHref = computed(() =>
  `https://wa.me/${whatsapp.value}?text=${encodeURIComponent(ui.value.whatsappGreeting)}`)
const location = computed(() => props.settings.location)
const availability = computed(() => props.settings.identity.availability[locale.value])
function socialIcon(href: string): IconName {
  return socialKind(href)
}
function socialAria(label: string): string {
  return `${ui.value.openLinkPrefix} ${label}`
}

type CopyState = 'idle' | 'success' | 'error'
const copyState = shallowRef<CopyState>('idle')
let copyTimer = 0

const copyStatusText = computed(() => {
  if (copyState.value === 'success') return form.value.copied
  if (copyState.value === 'error') return form.value.copyFailed
  return ''
})

async function copyEmail(): Promise<void> {
  let nextState: CopyState = 'error'
  try {
    await navigator.clipboard.writeText(email.value)
    nextState = 'success'
  } catch {
    // A disabled clipboard is a normal failure; the email stays selectable.
  }

  copyState.value = nextState
  window.clearTimeout(copyTimer)
  copyTimer = window.setTimeout(() => {
    copyState.value = 'idle'
  }, 3200)
}

onBeforeUnmount(() => window.clearTimeout(copyTimer))

// The section is hydrated as an island, so the static reveal script ignores
// it. Each panel owns the same quiet-absence cycle as the rest of the site.
const leftPanel = ref<HTMLElement | null>(null)
const rightPanel = ref<HTMLElement | null>(null)
const { armed: leftArmed } = useRevealCycle(leftPanel)
const { armed: rightArmed } = useRevealCycle(rightPanel)
</script>

<template>
  <section
    id="contact"
    class="contact-texture dot-field dot-field--body section-pad relative overflow-hidden bg-section"
    aria-labelledby="contact-title"
  >
    <span
      class="dot-extra"
      style="--dot-extra-top: 58%; --dot-extra-reach: 40% 90%; --dot-field-strength: 54%"
      aria-hidden="true"
    />
    <span
      class="dot-extra"
      style="
        --dot-extra-top: 88%;
        --dot-extra-focus: 0% 50%;
        --dot-extra-reach: 36% 86%;
        --dot-extra-height: 480px;
        --dot-field-strength: 50%;
      "
      aria-hidden="true"
    />
    <span
      class="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-soft/45 to-transparent"
      aria-hidden="true"
    />
    <img
      :src="coreDark"
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      width="1100"
      height="1100"
      class="theme-media-dark pointer-events-none absolute -right-28 top-28 hidden w-[340px] max-w-none opacity-20 @md:block @lg:w-[440px] @lg:opacity-30"
    />
    <img
      :src="coreLight"
      data-theme-core
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      width="1100"
      height="1100"
      class="theme-media-light pointer-events-none absolute -right-28 top-28 hidden w-[340px] max-w-none opacity-20 @md:block @lg:w-[440px] @lg:opacity-30"
    />
    <div class="shell relative">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.contact"
        :eyebrow="contact.eyebrow"
        :title="contact.title"
        :lead="contact.lead"
        title-id="contact-title"
        signal
      />
      <div
        class="grid gap-10 @lg:grid-cols-[minmax(0,620px)_minmax(0,420px)] @lg:justify-between @lg:gap-16 @xl:gap-24"
      >
        <div
          ref="leftPanel"
          class="contact-panel min-w-0"
          :class="{ 'is-armed': leftArmed }"
          style="--reveal-order: 0"
        >
          <h3
            v-if="contact.question"
            class="max-w-[620px] font-display text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-ink @md:text-[32px] @xl:text-[36px]"
          >
            {{ contact.question }}
          </h3>
          <p v-if="contact.paragraph.length" class="type-copy max-w-[520px] leading-[1.7] text-muted" :class="{ 'mt-5': contact.question }">
            <RichInline :nodes="contact.paragraph" :locale="locale" />
          </p>
          <div class="flex max-w-[720px] flex-col gap-2.5" :class="{ 'mt-7': contact.question || contact.paragraph.length }">
            <div class="contact-channel">
              <p class="mono-label mb-1.5 text-soft">{{ ui.emailChannelLabel }}</p>
              <div class="relative flex items-stretch gap-2 @md:max-w-[520px]">
                <span
                  class="contact-copy-trace"
                  :data-active="copyState === 'success' ? 'true' : 'false'"
                  aria-hidden="true"
                />
                <a
                  :href="`mailto:${email}`"
                  :aria-label="emailAria"
                  class="contact-pill contact-pill--primary contact-pill--email min-w-0 flex-1"
                >
                  <span class="contact-pill-icon" aria-hidden="true">
                    <UiIcon name="mail" :size="11" />
                  </span>
                  <span class="truncate">{{ email }}</span>
                </a>
                <button
                  type="button"
                  data-copy-email
                  :data-email="email"
                  :data-copied="copyState === 'success' ? 'true' : 'false'"
                  class="contact-pill contact-pill--primary w-auto shrink-0 justify-center gap-2 px-4"
                  :aria-label="form.copyEmail"
                  @click="copyEmail"
                >
                  <span :hidden="copyState === 'success'">
                    <UiIcon name="copy" :size="13" />
                  </span>
                  <span :hidden="copyState !== 'success'">
                    <UiIcon name="check" :size="13" />
                  </span>
                  <span class="contact-copy-label type-meta font-mono uppercase tracking-[0.06em]">{{ ui.copyLabel }}</span>
                </button>
              </div>
            </div>
            <div aria-live="polite" class="min-h-[16px]">
              <p
                data-copy-status
                :data-success="form.copied"
                :data-failure="form.copyFailed"
                class="type-meta font-mono uppercase tracking-[0.06em]"
                :class="copyState === 'error' ? 'text-danger' : 'text-soft'"
              >
                {{ copyStatusText }}
              </p>
            </div>
            <div class="contact-channel">
              <p class="mono-label mb-1.5 text-soft">{{ ui.whatsappChannelLabel }}</p>
              <a
                :href="whatsappHref"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="whatsappAria"
                class="contact-pill contact-pill--primary @md:max-w-[520px]"
              >
                <span class="contact-pill-icon" aria-hidden="true">
                  <UiIcon name="whatsapp" :size="11" />
                </span>
                <span>{{ phone }}</span>
                <UiIcon name="arrow-up-right" :size="11" class="ml-auto shrink-0 text-muted" />
              </a>
            </div>
            <p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] leading-relaxed text-muted">
              <span class="inline-block size-1.5 shrink-0 rounded-full bg-status" aria-hidden="true" />
              <span>{{ availability }}</span>
              <span aria-hidden="true">·</span>
              <span>{{ location.label[locale] }} ({{ location.timezone }})</span>
            </p>
            <div v-if="contact.badges.length" class="my-2 flex flex-wrap gap-2">
              <span
                v-for="(badge, index) in contact.badges"
                :key="index"
                class="max-w-full break-words rounded-full border border-line px-3 py-1.5 font-mono text-[11px] uppercase leading-tight tracking-[0.05em] text-muted"
              >
                {{ badge }}
              </span>
            </div>
            <div v-if="socials.length" class="grid gap-2.5 pt-1 @md:grid-cols-2">
              <a
                v-for="social in socials"
                :key="social.href"
                :href="social.href"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="socialAria(social.label)"
                class="contact-pill"
              >
                <span class="contact-pill-icon" aria-hidden="true">
                  <UiIcon :name="socialIcon(social.href)" :size="11" />
                </span>
                <span>{{ social.label }}</span>
                <UiIcon name="arrow-up-right" :size="11" class="ml-auto shrink-0 text-muted" />
              </a>
            </div>
          </div>
        </div>

        <div
          ref="rightPanel"
          class="contact-panel min-w-0"
          :class="{ 'is-armed': rightArmed }"
          style="--reveal-order: 1"
        >
          <PlateFrame tone="page">
            <div class="flex items-center gap-3 border-b border-line px-5 py-3.5 @md:px-6">
              <p
                id="contact-form-title"
                class="mono-label flex items-center gap-2 text-soft"
              >
                <span
                  class="inline-block size-1.5 shrink-0 rounded-full bg-line-strong"
                  aria-hidden="true"
                />
                {{ contact.formTitle || form.eyebrow }}
              </p>
              <span class="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
            <p v-if="contact.formDescription" class="type-support px-5 pt-4 text-muted @md:px-6">{{ contact.formDescription }}</p>
            <ContactForm :email="email" />
            <noscript>
              <p class="type-support border-t border-line px-5 py-4 leading-relaxed text-muted @md:px-6">
                {{ form.noscript }}
                <a :href="`mailto:${email}`" class="text-soft underline decoration-line-strong underline-offset-4">{{ email }}</a>
                ·
                <a :href="`https://wa.me/${whatsapp}`" class="text-soft underline decoration-line-strong underline-offset-4">{{ copy.ui.whatsappLink }}</a>
              </p>
            </noscript>
          </PlateFrame>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.contact-texture {
  --dot-field-focus: 0% 0%;
  --dot-field-reach: 40% 100%;
  --dot-field-strength: 60%;
  --dot-field-fade: 70%;
}

.contact-pill--primary {
  border-color: var(--c-control);
  background-color: color-mix(in srgb, var(--c-panel) 34%, var(--c-page));
}

.contact-pill[data-copied='true'] {
  border-color: color-mix(in srgb, var(--c-soft) 70%, transparent);
  color: var(--c-soft);
}

/* The mail glyph duplicates the address it sits beside; below 380px the
 * address itself matters more than the icon, so the pill reclaims the space
 * instead of truncating the one contact detail the visitor needs. */
@container (max-width: 26rem) {
  .contact-copy-label {
    display: none;
  }
}

@container (max-width: 23.6875rem) {
  .contact-pill--email {
    padding-inline: 0.9rem;
  }

  .contact-pill--email .contact-pill-icon {
    display: none;
  }
}

.contact-copy-trace {
  position: absolute;
  inset-inline: 0;
  bottom: -7px;
  height: 1px;
  pointer-events: none;
  opacity: 0;
  transform: scaleX(0);
  transform-origin: left center;
  background-image: linear-gradient(
    90deg,
    transparent,
    var(--c-soft) 12%,
    var(--c-aqua) 82%,
    transparent
  );
}

@media (prefers-reduced-motion: no-preference) {
  .contact-copy-trace[data-active='true'] {
    animation: contact-copy-trace 560ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .contact-panel {
    transition:
      opacity 480ms cubic-bezier(0.16, 1, 0.3, 1) calc(var(--reveal-order, 0) * 80ms),
      transform 480ms cubic-bezier(0.16, 1, 0.3, 1) calc(var(--reveal-order, 0) * 80ms);
  }

  .contact-panel.is-armed {
    opacity: 0;
    transform: translate3d(0, 10px, 0);
    transition: none;
  }
}

@keyframes contact-copy-trace {
  0% {
    opacity: 0;
    transform: scaleX(0);
  }
  18% {
    opacity: 1;
  }
  72% {
    opacity: 1;
    transform: scaleX(1);
  }
  100% {
    opacity: 0;
    transform: scaleX(1);
  }
}
</style>
