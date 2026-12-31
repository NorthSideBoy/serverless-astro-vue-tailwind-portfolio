# Adding or Changing a Section

This guide takes a section from decision to verified implementation. It covers
local Astro sections, managed Vue SSR-only sections and hydrated Vue islands.

For the rules behind these steps, see [../conventions.md](../conventions.md).
For the rationale, see [../architecture.md](../architecture.md).

## 1. Choose the rendering path

```text
Does the section render content from Firestore?
├── No ── Does it need client state or browser events?
│         ├── No  → Astro component
│         └── Yes → Astro component + src/scripts/*
└── Yes ─ Does it need client state or browser events?
          ├── No  → Vue entry with no client directive (`*Content.vue`)
          └── Yes → Vue entry with the smallest client directive (`*Island.vue`)
```

Use the smallest solution:

| Interaction | Prefer |
| --- | --- |
| Copy to clipboard, tabs, menu, counters, plate animation | Astro + `src/scripts/` |
| Form with validation and a network write | Vue island, `client:visible` |
| Project filtering | Vue island, `client:load` |
| Carousel or details below the fold | Vue island, `client:visible` |
| Reviews with a full-list link | SSR-only Vue entry; full list on its own route |
| Non-critical interaction after first paint | Vue island, `client:idle` |

## 2. Add a local Astro section

Use this path for UI copy or a new structural surface that needs no client
state. Fixed section bodies come from `siteSections` and are passed as props;
only UI, validation, navigation and accessibility strings stay in
`src/data/content.ts`.

1. Create `src/components/<feature>/astro/<Name>Section.astro`.
2. Type the props and read only UI/auxiliary copy from `src/data/content.ts`.
   Implicit labels and actions (buttons, singular/plural relation labels, unit
   labels) belong there, not in the managed section document.
3. Render semantic HTML with the existing UI primitives.
4. Add the section to the page composer (`HomePage.astro` for home sections).
5. Add the fixed section to `src/data/sections/definitions.ts` and the schema in
   `src/data/schemas/siteSection.ts` only when the section is part of the fixed
   dossier.

```astro
---
import type { Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/astro/SectionHeader.astro'

interface Props { locale: Locale; section: SiteSections['services'] }
const { locale, section } = Astro.props
const header = section[locale]
---
<section id="services" aria-labelledby="services-title">
  <SectionHeader
    eyebrow={header.eyebrow}
    title={header.title}
    lead={header.lead}
    titleId="services-title"
  />
  <!-- primary/complementary services from header.primary / header.complementary -->
</section>
```

If the section needs a small behaviour, add a script file in `src/scripts/` and
import it from the Astro component:

```astro
<script>import '@/scripts/skills-areas';</script>
```

## 3. Add a managed Vue SSR-only section

Use this path for Firestore content that only needs to be printed.

### 3.1 Build the feature component

Create `src/components/<feature>/vue/<Name>Section.vue`:

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import type { ExperienceEntry } from '@/data/experience'

const props = defineProps<{
  locale: Locale
  items: ExperienceEntry[]
}>()

const visibleItems = computed(() => props.items)
</script>

<template>
  <section id="experience">
    <article v-for="item in visibleItems" :key="item.id">
      {{ item.summary[locale] }}
    </article>
  </section>
</template>
```

Keep data derivation in `computed` values. Do not fetch Firestore and do not
read browser APIs during setup.

If the section introduces a new Firestore collection, register it in
`src/data/schemas/registry.ts`, the fixtures, `firestore.rules`, the media
reference scan in `workers/media/references.ts` when it can reference media, and
`PUBLIC_COLLECTIONS` in `workers/publisher/firestore.ts`. Without the Publisher
entry, the cron will never detect changes in that collection.

Fixed dossier sections are not free-form: add the id to
`src/data/sections/definitions.ts`, add its discriminated schema in
`src/data/schemas/siteSection.ts`, update `validateContentGraph` (it derives the
expected count from `sectionIds`) and add representative **synthetic** copy to
`src/lib/server/fixtures.ts`. Fixtures must not import production editorial
modules or copy real portfolio content, UUIDs or contact data (R-DATA-05). The
editor renders only the groups declared in the registry, so do not add a field
the public component does not read.

### 3.2 Add the island entry

Create `src/components/islands/<feature>/<Name>Content.vue`:

```vue
<script lang="ts">
import ExperienceSection from '@/components/home/vue/ExperienceSection.vue'

export default ExperienceSection
</script>
```

Use the `Content` suffix because this entry has no `client:*` directive.
SSR-only, prop-driven entries export the view directly; `withIslandContext` is
for hydrated `*Island.vue` entries that need locale, route or preference
context.

### 3.3 Pass it from Astro

Import the entry from `islands/` and pass validated data:

```astro
---
import ExperienceSection from '@/components/islands/home/ExperienceContent.vue'
import { loadContent } from '@/lib/server/content'
import type { Locale } from '@/data/content'

const { locale } = Astro.props as { locale: Locale }
const data = await loadContent()
---
<ExperienceSection
  locale={locale}
  entries={data.experience}
  projects={data.projects}
  reviews={data.reviews}
  section={data.sections.experience}
/>
```

Do not add a client directive. The server HTML is the deliverable.

## 4. Add an interactive Vue island

Use this path only when the section needs client state or browser events.

### 4.1 Build the feature component

Keep the interaction and the content it controls in the same Vue tree. For
example, the projects index owns its filter and its cards so the filter can
drive the grid directly.

```vue
<script setup lang="ts">
import { shallowRef } from 'vue'
import type { Project } from '@/data/projects'

const selected = shallowRef<'all' | 'collaborations'>('all')
const props = defineProps<{ projects: Project[] }>()
</script>

<template>
  <div>
    <button
      type="button"
      :aria-pressed="selected === 'collaborations'"
      @click="selected = 'collaborations'"
    >
      Collaborations
    </button>
    <article v-for="project in props.projects" :key="project.id">
      {{ project.title.es }}
    </article>
  </div>
</template>
```

### 4.2 Add the island entry

Use the `Island` suffix:

```vue
<script lang="ts">
import { withIslandContext } from '@/lib/withIslandContext'
import ProjectsIndex from '@/components/projects/vue/ProjectsIndex.vue'

export default withIslandContext(ProjectsIndex)
</script>
```

### 4.3 Hydrate from Astro with the smallest directive

```astro
<ProjectsIndex
  locale={locale}
  page="projects"
  path={path}
  content={{ sections: data.sections, projects: data.projects, experiences: data.experience, reviews: data.reviews }}
  client:load
/>
```

Choose `client:visible` or `client:idle` when the interaction is below the fold
or not critical to first paint.

### 4.4 Keep the initial HTML complete

If a record is part of the published content, render it in the server output and
hide it with `hidden` when collapsed. Do not use `v-if` to keep published records
out of the initial HTML.

## 5. Add a progressive-enhancement script

Use a script when an Astro section needs a small interaction but not a Vue tree.

1. Add `src/scripts/<behaviour>.ts`.
2. Select elements with `data-*` attributes.
3. Guard missing APIs and reduced motion.
4. Clean up on `pagehide`.
5. Import the script from the owning Astro component.

```ts
const button = document.querySelector<HTMLButtonElement>('[data-copy-email]')
if (button) {
  button.addEventListener('click', () => {
    // enhance the existing HTML
  })
}
```

Do not let the script hide or replace content inside `astro-island`.

## 6. Add or update tests

### Architecture

If the change introduces a new boundary or provenance rule, update
`tests/architecture.test.ts`.

### Browser

If the change affects HTML without JavaScript, deep links, keyboard behaviour,
theme, locale or an interaction, add a case to `tests/browser.test.ts`.

### Contracts

If the change adds a schema, a relation or a public mapper, add a unit test in
`tests/` and use the fixture source where appropriate.

## 7. Verify

```sh
npm run check
npm test
npm run build:fixture
npm run test:browser
```

For browser tests, confirm:

- the content is present with JavaScript disabled;
- the interaction works with keyboard and pointer;
- the hash or locale URL is preserved when relevant;
- the page still works with reduced motion;
- no editorial private data appears in HTML or island props.

## Checklist

- [ ] The content source is local or Firestore, and the renderer matches the
      decision table.
- [ ] Astro imports Vue only from `src/components/islands/`.
- [ ] The entry is `*Content.vue` if SSR-only and `*Island.vue` if hydrated.
- [ ] Hydrated `*Island.vue` entries use `withIslandContext`; SSR-only entries
      export the view directly.
- [ ] The hydration directive is the smallest one that works.
- [ ] A new Firestore collection is registered in the schemas, fixtures, rules
      and the Publisher fingerprint.
- [ ] Published content is in the initial HTML.
- [ ] Local interactions use `src/scripts/` when Vue is unnecessary.
- [ ] Links use `toHref` or `RouterLink` inside Vue.
- [ ] Translated text has `lang`.
- [ ] Keyboard, focus and reduced motion still work.
- [ ] Architecture and browser tests are updated when the boundary changes.
