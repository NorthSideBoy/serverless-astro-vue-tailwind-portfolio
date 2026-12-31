# Engineering Conventions

This is the normative reference for changing the portfolio. It describes the
rules that keep Astro, Vue, Firestore content and browser scripts on the correct
side of the rendering boundary.

For the reasoning behind these rules, see [architecture.md](architecture.md).
For a practical recipe, see [guides/adding-a-section.md](guides/adding-a-section.md).

## How to read this document

- **MUST** — required. A change that violates it is a defect.
- **MUST NOT** — forbidden.
- **SHOULD** — the default. Deviate only with a concrete reason and a comment.
- **MAY** — optional.

Rule identifiers are stable. Cite them in reviews and commits when a change is
about a convention rather than a feature.

The rules describe the current working tree. If the code and this document
disagree, treat the code as the starting point, decide which one is wrong, and
fix both in the same change.

## 1. Repository and feature layout

### R-LAYOUT-01 — Organize components by feature first

Components live under `src/components/<feature>/`. Each feature uses render
layers:

```text
src/components/
├── chrome/
│   └── astro/
├── home/
│   ├── astro/
│   └── vue/
├── projects/
│   ├── astro/
│   └── vue/
├── blog/
│   ├── astro/
│   ├── lib/
│   └── vue/
├── reviews/
│   ├── astro/
│   └── vue/
├── admin/
│   └── vue/
├── ui/
│   ├── astro/
│   └── vue/
└── islands/
    ├── blog/
    ├── home/
    ├── projects/
    └── reviews/
```

- `astro/` — components rendered entirely during the build.
- `vue/` — Vue implementation imported by another Vue component or an island.
- `lib/` — feature-specific non-component helpers, when needed.
- `islands/` — the only Vue entries that Astro may import.

`src/components/README.md` is the short entry point for this layout.

### R-LAYOUT-02 — Do not put loose component files at the components root

`src/components/` must contain only feature directories and `README.md`.
`tests/architecture.test.ts` enforces this.

### R-LAYOUT-03 — Keep cross-feature dependencies explicit and rare

A feature may depend on `ui`, `chrome` or an island entry. The only planned
cross-feature content dependencies are the home page using the blog teaser and
the home review section using the shared review card/invite from `reviews`.
Add a new cross-feature import only when the composition genuinely belongs to
the consuming page.

The private admin preview is a deliberate exception: it renders the shared
public Vue item and section views directly inside the preview panel so the
editor sees the same component as the build for the selected document only.
Public presentation lives in feature `vue/` views that Astro renders through
`components/islands/` wrappers; list sections compose extracted item views
(`ExperienceEntryView`, `EducationItemView`, `CertificationItemView`,
`StackTileView`, `StackGroupView`, `FeaturedProjectView`, etc.) and the preview
mounts just the edited item. Shared views use container-query breakpoints
(`@md:`/`@lg:` and `@container` wrappers) so the panel width drives responsive
layout without an iframe. Admin preview adapters stay under
`src/components/admin/vue/preview/`, do not share state with public islands
and never load admin code from a public page. Preview-only data projection may
use `publicContent.ts`, the canonical mappers and the lazy preview icon
catalog; never import admin modules from public features.

## 2. Astro conventions

### R-ASTRO-01 — Use `.astro` for local content, page structure and metadata

Local content from `src/data/content.ts`, route composition, layout, `<head>`,
canonical URLs, alternates and page-level SEO belong in `.astro` files. Managed
section headers and identity values arrive as typed props from `loadContent()`.

```astro
---
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
const { locale, section } = Astro.props as { locale: Locale; section: SiteSections['about'] }
const copy = content[locale]
---
<h2>{section[locale].title}</h2>
<p>{copy.about.recordLabel}</p>
```

### R-ASTRO-02 — Type component props

Declare a `Props` interface or a typed destructure from `Astro.props`. Do not
use untyped page-level data.

### R-ASTRO-03 — Import Vue only through `components/islands/`

An `.astro` file **MUST NOT** import a `.vue` file outside
`src/components/islands/`. `tests/architecture.test.ts` enforces this.

```astro
---
// Correct
import StackSection from '@/components/islands/home/StackContent.vue'
// Incorrect
// import StackSection from '@/components/home/vue/StackSection.vue'
---
```

### R-ASTRO-04 — Hydrate only in the Astro consumer

`client:*` directives belong on the entry imported by `.astro`. Do not put a
directive on a child component or expect a `.vue` file to hydrate itself.

### R-ASTRO-05 — Import client scripts through `src/scripts/`

Astro-owned interactions use a module script that imports a file from
`src/scripts/`:

```astro
<script>import '@/scripts/site-chrome';</script>
```

The script must not fetch primary content. It enhances the HTML that Astro
already rendered.

### R-ASTRO-06 — Keep SEO in Astro

Title, description, canonical URL, alternate locales, indexability, Open Graph,
Twitter Cards, the robots meta tag and JSON-LD are Astro responsibilities,
including when the values come from Firestore. The HTML `<head>` must be
complete before Vue runs.

## 3. Vue conventions

### R-VUE-01 — Use Composition API and `<script setup lang="ts">`

All Vue components use `<script setup lang="ts">`. Do not introduce the Options
API. The two fragment-root inline renderers (`RichInline.vue` and
`ArticleInline.vue`) are the documented exception: they use `defineComponent`
with typed runtime props and `inheritAttrs: false` because their root is a
fragment of inline nodes. Any new Options-API-style component is not allowed.

### R-VUE-02 — Type the public contract

Use type-based `defineProps`, `defineEmits` and `defineModel`. Keep props
read-only; derive values with `computed` instead of mutating them.

```vue
<script setup lang="ts">
import { computed } from 'vue'
import type { Project } from '@/data/projects'

const props = defineProps<{ project: Project }>()
const title = computed(() => props.project.title)
</script>
```

Use `defineModel` only for a genuine two-way component contract, as in
`ProjectsFilter.vue`.

### R-VUE-03 — Derive display data outside the template

Filtering, sorting, grouping, relation lookup and label selection belong in
`computed` values or pure helpers, not in complex template expressions.

### R-VUE-04 — Never import an Astro component from Vue

A `.vue` file **MUST NOT** import an `.astro` file. Use props, slots or a
feature-specific Vue component instead. `tests/architecture.test.ts` enforces
this.

### R-VUE-05 — Keep setup server-render safe

Do not read `window`, `document`, `localStorage` or browser-only APIs during
setup without a guard. Browser work belongs in `onMounted` or in a script that
only runs in the browser.

### R-VUE-06 — Keep published content in the initial HTML

If a record is part of the published page, render it in the server output. To
collapse it, use `hidden` or CSS, not `v-if`. Use `v-if` for transient UI that
does not need to exist before interaction.

The reviews section is the reference example: the home renders its first five
approved reviews directly in the HTML with no hidden cards or client
expansion. The complete approved list lives on `/resenas/` and `/en/reviews/`
as an SSR-only index, and a plain link takes visitors there when there are more
than five reviews.

`tests/architecture.test.ts` enforces the client boundary (no `fetch`,
Firestore reads or public repository imports in public content surfaces, no
`client:only` in public `.astro` files) and `tests/rendering.test.ts` verifies
that a hydrated public island prints its build props into the server HTML. The
private `/admin/` application is excluded from these checks (R-AUTH-05).

### R-VUE-07 — Keep public content out of client Firestore queries

Vue receives validated public content through props. Firestore remains a
build-time source for the home, projects, experience, blog and review lists.

On public pages, the browser performs exactly two writes and one owner-only
read:

- the visitor review flow may read and write the signed-in visitor's own
  review document (looked up by `authorUid`) through `src/lib/reviews/`;
- the contact form may append one document to `forms` through
  `src/lib/forms/`, only for the signed-in Google visitor and only after an
  explicit submit.

The private `/admin/` panel is the separate exception (R-AUTH-05): it may read
and write editorial Firestore collections and read `forms` directly, but only
through rules that require the server-assigned `admin` claim. Public pages still
never query Firestore at runtime. All Firebase sign-in surfaces share one Auth
session through `src/composables/useGoogleSession.ts`; signing in or out in one
applies to the others after hydration. Neither public feature may read another
visitor's review, list either collection or approve a review from the browser. The contact form **MUST NOT**
statically import the Firebase SDK, the forms repository or the notification
client; the repository and notification client load dynamically inside the
submit handler, while the session composable resolves the shared Auth state on
mount.

`tests/architecture.test.ts` keeps the public content surfaces free of
client-side data loading (`fetch`, Firestore reads and public repository
imports). The private `/admin/` panel is excluded from that check and remains
governed by R-AUTH-05.

### R-VUE-08 — Gate preview behaviour through the surface context

Public views are shared with the isolated CMS preview. Behaviour that must not
leave the preview (Firebase Auth, reveal animations) **MUST** read the typed
context from `src/composables/useSurfaceContext.ts`:

- `withIslandContext` provides `mode: 'public'` with `auth` and `reveal`
  enabled.
- `src/components/admin/vue/preview/PreviewSurface.vue` is the only provider of
  `mode: 'preview'`, which disables both capabilities by default.
- A public view or composable **MUST NOT** branch on "am I in preview" through
  its own flag, prop or admin import. Purely visual variants (for example
  `ProjectTile`'s `variant` prop or `ReviewCard`'s `preview` prop) remain
  presentational props and do not grant capabilities.
- Add a capability only when a real consumer exists, and declare it in
  `SurfaceCapabilities`.

`tests/architecture.test.ts` and `tests/surface-context.test.ts` enforce the
provider boundary, the safe preview defaults and the absence of the old
ad-hoc preview context.

## 4. Islands and hydration

### R-ISL-01 — `islands/` is the import boundary

Astro imports Vue only from `src/components/islands/`. The directory may contain
SSR-only entries and hydrated entries.

This is an import boundary, not a hydration boundary. A file under `islands/`
does not automatically receive client JavaScript.

### R-ISL-02 — Name entries by their rendering mode

- `*Island.vue` — hydrated entry.
- `*Content.vue` — SSR-only entry.

```text
src/components/islands/projects/ProjectsIndexIsland.vue  // client:load
src/components/islands/blog/ArticleContent.vue           // no client directive
```

### R-ISL-03 — Use `withIslandContext` for hydrated entries

Hydrated `*Island.vue` entries export the view wrapped with `withIslandContext`
from `src/lib/withIslandContext.ts`.

```vue
<script lang="ts">
import { withIslandContext } from '@/lib/withIslandContext'
import ProjectsIndex from '@/components/projects/vue/ProjectsIndex.vue'
export default withIslandContext(ProjectsIndex)
</script>
```

SSR-only `*Content.vue` entries that receive all their content as props may
export the view directly. `StackContent`, `ExperienceContent`, `EducationContent`
and `CertificationsContent` are prop-driven and do not need preference or route
context. `tests/architecture.test.ts` enforces the rule for `*Island.vue`.

The wrapper provides locale, route and content context per island. Do not
duplicate that setup in every feature.

### R-ISL-04 — Default to SSR-only

Managed content that only prints **MUST NOT** have a `client:*` directive.
Articles, the blog index, stack, experience, education and certifications are
the reference examples.

### R-ISL-05 — Choose the smallest hydration directive

| Need | Directive |
| --- | --- |
| No client state | none |
| Must be interactive immediately | `client:load` |
| Interaction below the fold | `client:visible` |
| Non-critical interaction after first paint | `client:idle` |

`client:only` is not used for public content because it gives up server HTML and
SEO. `tests/architecture.test.ts` rejects `client:only` in public `.astro`
files, and `scanPublicHtml` in `scripts/release.mjs` rejects it plus any
`<astro-island>` without the `ssr` attribute in the built public HTML. The
private `/admin/` application is excluded from both checks (R-AUTH-05).

### R-ISL-06 — Pass serializable props to hydrated islands

Props passed to a hydrated island must be serializable. SSR-only entries should
also receive plain data. Do not pass functions, class instances or live browser
objects; load dynamic data in the build or derive it inside the island.

## 5. Provenance decision table

Use this table before creating a component:

| Content source | Needs client state or events? | Implementation |
| --- | --- | --- |
| `src/data/content.ts` | No | Astro component |
| `src/data/content.ts` | Yes | Astro component + `src/scripts/*` |
| Firestore | No | Vue entry with no `client:*` |
| Firestore | Yes | Vue entry with the smallest `client:*` |
| SEO metadata or route structure | Either | Astro, always |

If a local section needs only a small interaction, prefer an Astro component
plus a focused script over hydrating a Vue tree.

## 6. Composition and slots

### R-COMP-01 — Use slots for static children of an interactive shell

Astro may pass children to a Vue entry. `withIslandContext` forwards default and
named slots to the Vue component.

```vue
<!-- Interactive Vue shell -->
<template>
  <section>
    <slot name="contact" />
  </section>
</template>
```

```astro
<InteractiveShell locale={locale} page="home" path={path}>
  <div slot="contact">Static Astro content</div>
</InteractiveShell>
```

The Vue component must not import the Astro component; it only receives the
rendered children.

### R-COMP-02 — Do not use slots for managed data

Pass Firestore records as props. Slots are for Astro-rendered presentation that
the Vue shell cannot produce itself.

> Current status: no shipped section uses slot forwarding after the header and
> footer became Astro wrappers, but the chrome views themselves are still
> SSR-only Vue entries. The capability is supported and covered by
> `tests/islands.test.ts`.

## 7. Cross-island state and storage

### R-STATE-01 — Do not share Vue state between islands

Islands are separate Vue roots. Do not rely on a module-level `reactive` object,
a singleton store or an event bus to synchronise them.

Use one of these channels instead:

- the URL and hash;
- `localStorage` for durable preferences;
- `sessionStorage` for one-shot navigation handoffs;
- DOM attributes such as `data-theme`;
- serialized props from Astro.

### R-STATE-02 — Theme contract

- Storage key: `localStorage["sl-theme"]`.
- DOM contract: `<html data-theme="dark|light">`.
- Initial application: inline script in `Layout.astro`.
- Toggle binding: `[data-theme-toggle]` in `src/scripts/site-chrome.ts`.
- CSS: semantic tokens react to `data-theme`.

Do not create a second theme storage key or a parallel theme class.

### R-STATE-03 — Locale contract

- Spanish is the unprefixed route.
- English is under `/en`.
- A locale switch is a real navigation, not in-memory state.
- Preserve the hash and save the scroll offset with
  `sessionStorage["sl-locale-scroll"]` before navigating.
- `src/scripts/locale-scroll.ts` restores the offset after load.

Do not add an in-place locale toggle that leaves the URL stale.

### R-STATE-04 — Hash and deep-link contract

- The URL hash is the shared section state.
- `src/scripts/site-chrome.ts` rewrites the hash with `history.replaceState`.
- `src/router/scrollControl.ts` pauses that rewrite while a deep-link scroll is
  in progress.
- `provideRoute` listens for `hashchange`.
- Every approved review has an anchor on the public review index; relation
  links from projects and experiences target `/resenas/#review-...` or
  `/en/reviews/#review-...` so no review is unreachable when the home only shows
  the newest five.

Do not replace native anchor navigation with a separate JavaScript router.

### R-STATE-05 — Guard storage access

Every `localStorage` or `sessionStorage` call is wrapped in `try/catch` or
otherwise guarded. A disabled or full storage area must not break the page.

## 8. Routing, links and internationalization

### R-I18N-01 — Use localized routes

Public routes are:

- `/`, `/proyectos/`, `/blog/`, `/blog/:slug/`, `/resenas/`;
- `/en/`, `/en/projects/`, `/en/blog/`, `/en/blog/:slug/`, `/en/reviews/`;
- review utility routes: `/resenas/escribir/`, `/resenas/panel/`,
  `/en/reviews/write/`, `/en/reviews/panel/`.

Each locale uses its own route segments: English never reuses a Spanish segment
such as `proyectos` or `resenas`. Every public URL ends with a slash.

`src/data/paths.ts` is the source of truth for route paths. Vue links must use
`toHref` or `RouterLink` from `src/router/astroRouter.ts`, not hand-built paths.
Named destinations include `{ name: 'article', slug }`. `alternateLocalePath`
maps a pathname to the same page in the other locale, so the locale switch,
`hreflang` alternates and redirects do not depend on prefixing alone. The old
English paths `/en/proyectos/`, `/en/resenas/` and `/en/resenas/panel/`
redirect to their current equivalents.

Blog indexes are scoped to their locale. An article without a translation stays
in the other locale's blog; do not generate a fallback route or a cross-language
card.

### R-I18N-02 — Mark translated text

Translated titles, excerpts, categories, article bodies and labels carry the
correct `lang` attribute. The document language is set in `Layout.astro`.

Visitor reviews are not translated. Each review stores the portfolio locale at
publish time and renders its quote with `lang`; the locale is silent in the UI
(no selector and no badge).

### R-I18N-03 — Preserve the fragment across locale changes

The `LocaleSwitch.astro` link flow, completed by `src/scripts/site-chrome.ts`,
keeps the current hash when changing language. Do not drop the hash during a
locale navigation.

### R-SEO-01 — SEO belongs to Astro

Even when title or description comes from Firestore, compute it in the Astro
route and pass it to `Layout.astro`. Do not update metadata from a hydrated
island for primary content.

### R-SEO-02 — Build JSON-LD and social metadata in Astro

Use the pure builders in `src/lib/seo.ts` to generate JSON-LD and pass the result
to `Layout.astro`. Keep `@id` values and absolute URLs stable across renders.
Structured data must describe visible content: `Review`, `Rating` and
`AggregateRating` appear only on the public review index, only for reviews and
ratings rendered there, and never fabricate a rating or aggregate. Self-hosted
reviews about the site owner are not eligible for Google star snippets; do not
add unrelated schema types or claims to chase them. `serializeJsonLd` must
escape `<` before the script is rendered.

### R-SEO-03 — Generate the sitemap from the validated snapshot

The sitemap is built from `loadContent()` by
`src/pages/sitemap-0.xml.ts` through `src/lib/sitemap.ts`. It must contain only
canonical, indexable URLs, with `lastmod` for articles and approved reviews and
`xhtml:link` alternates for pages available in both locales. Include the review
index only when approved reviews exist; do not add URLs that are `noindex`,
redirects or missing translations.

## 9. Content, schemas and media

### R-DATA-01 — Validate at the build boundary

Every Firestore collection is parsed with its Zod schema. The content graph is
validated before pages are generated. An empty collection is a build error,
except `reviews`: a new site has no approved reviews and must still build to
show the empty state and the review call to action.

### R-DATA-02 — Use UUID document IDs and article URL slugs

Every Firestore document ID is a UUID v4 generated by
`crypto.randomUUID()` and mirrored in `data.id`. Only articles store a stable,
human-readable `slug`, used for `/blog/:slug/`. Fixed sections use `sectionId`
(`hero`, `about`, …), and exactly one settings document exists.

Projects, experiences, technologies and reviews relate through the UUID
document ID (`experienceIds`, `projectIds`, `tech[].id`, `stackGroupId`). Use
`newDocumentId()` and the helpers in `src/data/relations.ts` and
`src/data/anchors.ts` rather than constructing IDs or anchors by hand. Project
and experience anchors use UUIDs.

Article slugs are immutable after creation. Firestore has no unique constraint,
so the admin graph validation and build check for duplicates.

### R-DATA-03 — Keep non-public review fields out of public output

Public models expose only what the review card renders. `toPublicTestimonial`
keeps the author name, roles, photo, email, rating, quote, relations and
publication date, and strips `approved`, `authorUid`, `source` and `order`. The document `id` is a UUID; `authorUid` is the Firebase
Auth identity and is never rendered. The email is intentionally public in the
approved review; do not add other private fields to the public model.

### R-DATA-04 — Keep media paths relative in Firestore

Store `/images/...` and `/files/...` paths in Firestore. The build prepends
`PUBLIC_MEDIA_URL`. Do not store absolute R2 URLs.

`public/images` and `public/files` are reserved for dynamic media and must not
exist in the repository. Static assets belong in `src/assets` or a non-reserved
public path.

### R-DATA-05 — Use fixtures for deterministic tests

Tests and local verification use `CONTENT_SOURCE=fixture`. Do not deploy a
fixture build.

Fixtures are synthetic and self-contained: they use deterministic fixture IDs
from `FIXTURE_IDS`, synthetic copy, and fake identity/contact data. They MUST
NOT import editorial modules from `src/data/`, reuse production UUIDs, or copy
real portfolio content. Tests assert against the fixture module or its exported
IDs, never against production editorial data.

### R-DATA-06 — Treat visitor reviews as untrusted input

Visitor reviews are validated twice: Zod at the build boundary and Firestore
Rules at the write boundary. Limits live in `REVIEW_LIMITS` (rating 1–5,
40–400 characters, 1–3 roles, up to 3 relations); the rules repeat the numbers
because they cannot import TypeScript. Every review requires an integer rating
from 1 to 5. Render review text as text interpolation, never `v-html`.

### R-DATA-07 — Publish only approved reviews

The build queries `reviews` with `where('approved', '==', true)`. Pending
reviews never enter the content graph. `approved` defaults to `false` on every
visitor write; only the administrator claim, the Admin SDK or the Console may
set it to `true`. After approval, the Publisher Worker requests a rebuild within
ten minutes, or immediately when the editor presses **Publicar ahora**. The
review appears after that build deploys.

### R-DATA-08 — Publish the review author identity intentionally

`author.email` is stored in the review document and published in the approved
review card as a `mailto:` link. Firestore Rules still allow only the owner and
the Admin SDK to read the stored document; the static build is the only place
that exposes the email. It is PII and therefore scrapeable. The access and
publish screens do not carry a dedicated public-email warning; the preview
shows the email in the card. Do not add other private fields to the public
model. Google profile photos
must match `*.googleusercontent.com`; the URL is capped at 4096 characters.
Firestore stores only the URL, not the binary; the `Avatar` falls back to
initials on load error. A future upload/proxy path should enforce the 10 MB
byte limit on the image itself.

### R-DATA-09 — Keep review identity immutable

Clients write `id` (UUID), `authorUid`, `source`, `anchorId` and `createdAt`
once. `id` is generated by `crypto.randomUUID()` and is independent from the
Firebase UID; `authorUid` is the owner lookup, `anchorId` is the public anchor,
`source` is `visitor`, and `approved` remains `false`. The owner reads their
review with a query filtered by `authorUid`; an unfiltered list is denied by
Firestore Rules. Updates may change only the author metadata, roles, quote,
locale, relations and `updatedAt`.

The administrator claim is the exception: it may change `approved`, `order`,
`quote`, relations, `updatedAt` and an editorial R2 photo (but never a visitor
Google photo). Editing an approved review's content requires
`approved: false` in the same write. Identity, source and anchor remain
immutable; `updatedAt` is written by the moderation transaction.

### R-DATA-10 — Treat contact messages as private, authenticated input


Every contact submission is validated with `contactDraftSchema` before the
write and again by Firestore Rules. The editable draft contains only `subject`
and `message`; `name`, `email` and `senderUid` come from the signed-in Google
session and are never form fields. Limits live in `CONTACT_LIMITS`; the rules
repeat them.

`forms` accepts only `create` from a verified Google account whose token email
and UID match `email` and `senderUid` in the document. The document ID and `id`
are UUIDs generated before the write. The public browser has no read, list,
update or delete access. The administrator claim may read and delete messages;
each deletion writes an append-only `adminAudit` record in the same
transaction; the audit document uses the deleted record's UUID as its ID so
Firestore Rules can verify both writes atomically with `getAfter`. The static
site never renders a stored message. Zod constrains the
payload but does not rate-limit; spam control belongs to App Check and usage
alerts.

### R-DATA-11 — Send email notifications after the write, best effort

Contact and new-review emails are sent with EmailJS from the browser, only
after Firestore confirms the write. `src/lib/notifications/emailjs.ts` owns the
template variables and the EmailJS call; it is imported dynamically on submit,
so no page loads EmailJS at startup.

- Only the EmailJS public key, service and template IDs are used. They are
  public browser identifiers and appear in the compiled JavaScript. They **MUST
  NOT** be treated as secrets, and the EmailJS private key **MUST NOT** be
  shipped or placed in a `PUBLIC_` variable.
- Notifications happen on creation only: a review edit or approval must not
  notify again.
- A failed, skipped or slow send must not repeat the write, reject the
  submission or turn the success state into an error. Firestore remains the
  record of truth.
- Visitor content and provider responses are never logged. The recipient is
  fixed inside EmailJS, never taken from browser input.
- Do not add a server, endpoint or hosting-specific function just to hide these
  identifiers. If they must be hidden, the whole notification design changes.

### R-DATA-12 — Keep the explicit publication order unique

Every collection with an `order` field stores a non-negative integer and keeps
it unique across the records its graph validates. For articles that includes
drafts; for reviews it is limited to approved rows. The CMS assigns `0..n-1` in
one batch following the order shown in its dialog; the dialog and the editor's
position bar display positions from 1 while Firestore stores them from 0. The
numeric `order` field is not editable in the individual editors: the shared
dialog is the only place that changes the publication order. A new record
receives the next value on save.

Articles sort by `publishedAt` descending first and use `order` only to break
ties within the same date. A reorder of approved reviews scopes the set to
`approved == true`, because pending reviews are outside the public graph.
Before writing, the CMS re-reads the current documents and rejects a stale list
or a changed position instead of overwriting another session. Ordering is a
Firestore change only: the public site keeps the previous order until the
Publisher Worker requests the next build, within ten minutes or through
**Publicar ahora**.

### R-DATA-13 — Give every managed field a public consumer

A field may exist in `siteSections` or `siteSettings` only when a public surface
reads it. Section schemas are per-ID discriminated unions; `note`, `more`,
`index` and `author` are not generic optional extras. `more` belongs only to
Projects, `index` only to Projects and Blog, and the article byline lives in
the `siteSettings` singleton. The section registry in `src/data/sections/definitions.ts`
is the single source for labels, anchors, surfaces and editor groups. Fixed
section bodies (About body/facts/roles, Services items, Skills areas/practices
and Hero stats) live with their section document. Prose fields use
`sectionInlineNode` or `sectionProseBlock`; structured fields stay typed.
Implicit labels and actions (button text, singular/plural relation labels, unit
labels, selected-state labels) are local UI copy in `src/data/content.ts`; they
MUST NOT be stored in section documents. Editorial headings and CTA copy may be
managed when changing them is a content decision.
### R-DATA-14 — Derive article dates and update timestamps

`updatedAt` is a system audit value written by the admin transaction; review
moderation writes a Firestore timestamp in the same transaction as the content
change. The article's editorial date is `contentUpdatedAt`; the save writes the
current date there. Editors MUST NOT expose `updatedAt` or `contentUpdatedAt`
as free-form inputs. An article's `publishedAt` is set from the save time on
its first transition to `published`, never from an editable draft; once set,
it remains unchanged across edits or later status changes. The CMS shows both
article dates as non-interactive metadata. `createdAt` remains immutable.

Only UI, validation, navigation and accessibility strings stay in
`src/data/content.ts`. Do not duplicate a public field across both stores.

## 10. Visitor review authentication

### R-AUTH-01 — Keep the Firebase web SDK out of SSR and public features

The Firebase web SDK is browser-only. It lives behind `src/lib/firebase/` and is
imported dynamically from `onMounted` or event handlers. A static import in a
component that Astro renders on the server is forbidden. The public content
surfaces — `home`, `projects`, `blog`, `chrome`, `ui`, their public islands and
`src/scripts/` — must never import `src/lib/firebase/` or `firebase/*`
statically. The contact form is the only home feature allowed to resolve Auth,
and it does so through `useGoogleSession` after hydration; the forms repository
and notification client load only from its submit handler. The private
`/admin/` entry may resolve Auth and Firestore for its login and administrative
reads, but the Firebase SDK still loads dynamically after hydration, never
during SSR, and `/admin/` is excluded from the public content checks.

### R-AUTH-02 — Only Google, only the owner

The login page exposes Google only. Contact and reviews share the same Google
session; signing in on either surface authenticates the other. A visitor's
browser resolves its own review with a list query filtered by
`where('authorUid', '==', uid)`; the document ID is a UUID, never the UID. It may
create/update that document while `approved == false`. It may create a `forms`
document only for its own UID and token email. It must not list reviews without
the owner filter, read another document, delete its document or change the
approval flag. The administrator claim is the separate exception defined in
R-AUTH-05.

### R-AUTH-03 — Keep auth pages out of search

`/resenas/escribir/`, `/resenas/panel/`, `/en/reviews/write/` and
`/en/reviews/panel/` are `noindex, follow`, have no canonical or alternate
metadata and are absent from the sitemap. `/resenas/` and `/en/reviews/` are the
public, indexable review index only when approved reviews exist.
`/admin/` is `noindex, nofollow, noarchive`, has no canonical and is
also absent from the sitemap. Do not add `/admin/` to `robots.txt` as
disallowed: crawlers must be able to read its neutral shell and see the noindex
directive. These routes are protected by authentication, never by robots
exclusion.

### R-AUTH-04 — Keep personalized data out of static HTML

The review access and panel pages and `/admin/` are prerendered. Their initial
HTML must contain only the neutral shell: no signed-in user name, email, photo,
review content, approval state, contact message or editorial record. The island
resolves the session after hydration. The public review index is separate: it
renders approved public reviews from the build snapshot.

### R-STATE-06 — Review draft storage

The review panel may persist a draft in `sessionStorage["sl-review-draft"]`
with the owner UID, a version and a timestamp. Never store the email. Clear the
draft on publish, sign-out and when an approved review is loaded. Guard every
storage access like R-STATE-05.

### R-STATE-07 — Keep CMS local state editorial-only

The administrative panel may persist an unsaved editorial draft in
`localStorage["sl-admin-draft:v1:<collection>:<id|new>"]` with a version, a
timestamp, the server base timestamp and only the collection document. Write it
only when the canonical normalized document differs from the saved baseline;
clear it on save, explicit delete, when it matches the current record and when
the user discards the local recovery offer. Validate stored shape and record ID
and discard invalid entries. Never store contact messages, review identity data,
a session token or a copied Firestore snapshot. The private inbox read state may
live in `localStorage["sl-admin-read-messages"]`; it is a bounded browser
convenience, not a source of truth. Article version snapshots may live in
`localStorage["sl-admin-article-history:v1:<articleId>"]`, capped by entry and
total size and cleared when the article is deleted. Guard every storage access
like R-STATE-05.

### R-AUTH-05 — Gate administrative data with the admin claim

`/admin/` is a Vue SPA wrapped by a single Astro document (R-ADMIN-01); the
wrapper prerenders only a neutral login shell and is `noindex`; it is absent
from the sitemap. The Vue application may read and write editorial Firestore
documents and read `forms` only when Firestore Rules see the server-assigned
`admin: true` claim. The client refreshes the ID token and checks the claim
before loading the panel, but the claim check in Rules is the security boundary.
Never serialize inbox or moderation data into Astro HTML and never import the
Firebase Admin SDK from client code. The client validates the Zod schemas and
content graph before writes; the build remains the final gate. CMS edits do not
become public until Workers Builds deploys them; the Publisher Worker requests
that build automatically within ten minutes or when the editor presses
**Publicar ahora**.

### R-ADMIN-01 — Keep `/admin/` a Vue SPA wrapped by one Astro document

`/admin/` is a Vue single-page application. Astro only writes its private HTML
wrapper: `src/pages/admin/index.astro` is the only admin page route and a
standalone document (it **MUST NOT** use `Layout.astro`). Its `<head>` owns the
`noindex, nofollow, noarchive` robots meta, `no-referrer`, the admin stylesheets,
favicon, title and the pre-paint theme script. Its `<body>` contains only the
skip link, one self-closing `<AdminIsland locale="es" page="admin" path="/admin/"
client:load />` with no children or slots, and the `<noscript>` fallback. The
wrapper **MUST NOT** call `loadContent()`, import public chrome, sections,
global styles or scripts, or pass editorial data as props.

`src/components/islands/admin/AdminIsland.vue` wraps `AdminApp.vue` with
`withIslandContext`. `AdminApp.vue` is the single Vue root: it gates access on
the Google session and the server-assigned `admin` claim (`useGoogleSession`,
`hasAdminAccess`), then renders `AdminAccessGate.vue` or lazily loads
`AdminWorkspace.vue`. Every panel screen, navigation control, dialog, editor,
storage browser and preview lives under `src/components/admin/**` and is Vue;
there are no `.astro` components under admin.

Navigation is client-side and owned by `AdminWorkspace.vue`: it uses the History
API (`pushState`, `replaceState`, `popstate`) with query-string routes under
`/admin/` (`?modulo=…&id=…&nuevo=1&grupo=…`). Because every route and refresh
resolves to `/admin/?…`, the static host serves `dist/admin/index.html` without
SPA rewrites. Do not add another page route under `src/pages/admin/`.
`src/pages/admin/tech-icons.json.ts` is the build-time JSON catalog for the
preview icons, not a page.

Allowed wrapper exceptions, and only these: the inline theme script, the skip
link, the `<noscript>` fallback, the Astro island runtime injected at build and
`tech-icons.json.ts`. The admin preview may import shared public Vue views
inside `PreviewSurface.vue` (`mode: 'preview'`); public entries must never
import admin modules. `withIslandContext` supplies the `auth` capability the
admin session uses. `/admin/` is excluded from the public HTML contract
(`scanPublicHtml`, R-TEST-02) and from the public content client-loading checks,
while R-AUTH-05 remains the security boundary.

## 11. Client scripts

### R-SCRIPT-01 — Scripts enhance, they do not render primary content

Files in `src/scripts/` may update the DOM, manage focus, observe visibility or
persist preferences. They must not fetch and render the main page content.

### R-SCRIPT-02 — Use `data-*` hooks

JavaScript selectors use `data-*` attributes, not presentation classes.

```html
<button data-copy-email data-email="hello@example.com">Copy</button>
```

### R-SCRIPT-03 — Clean up long-lived work

Remove listeners, disconnect observers and cancel animation frames on
`pagehide` when the script owns them. Passive scroll/resize listeners are the
default.

### R-SCRIPT-04 — Respect reduced motion and missing APIs

Guard `matchMedia`, `IntersectionObserver`, `clipboard` and similar APIs. When
reduced motion is requested, skip or immediately settle the animation.

### R-SCRIPT-05 — Do not touch `astro-island`

Vue owns hydrated subtrees. Static reveal or navigation scripts must ignore
elements inside `astro-island`; `src/scripts/reveal.ts` is the reference.

## 12. Styling, theme and motion

### R-STYLE-01 — Use semantic theme tokens

Prefer Tailwind classes backed by semantic tokens (`bg-page`, `text-ink`,
`border-line`, `text-soft`) over raw colours. Raw palette values are acceptable
only inside isolated artwork such as the identity plate. Shared tokens live in
`src/assets/main.css` and its ordered modules under `src/assets/main/`; the
private admin stylesheet imports its own ordered modules under
`src/styles/admin/` and consumes the same tokens instead of defining a second
palette.

### R-STYLE-02 — Theme through `data-theme`

Theme changes are expressed through `data-theme` and the semantic tokens in
`src/assets/main.css`. Do not add a second theme selector or hard-code a
component to one theme unless it is intentional artwork.

Theme-aware images use the `theme-media-dark` / `theme-media-light` classes.
Both variants may exist in the server HTML; CSS reveals the active one. When
`darkSrc` is absent or equal to `src`, render a single image instead of two
copies of the same source.

### R-STYLE-03 — Scope component styles

Use `<style scoped>` in Vue and Astro component styles for component-specific
motion or layout. Put tokens, resets and truly global rules in
`src/assets/main.css`.

### R-STYLE-04 — Gate motion

Animations run under `@media (prefers-reduced-motion: no-preference)` or check
the preference in script. Content must remain visible and usable when motion is
disabled.

### R-STYLE-05 — Route every UI glyph through `UiIcon`

UI glyphs are Lucide icons rendered by the twin primitives
`src/components/ui/astro/UiIcon.astro` and
`src/components/ui/vue/UiIcon.vue`.

- The public vocabulary lives in `src/components/ui/icon-names.ts`; names match
  Lucide's kebab-case names.
- Both wrappers expose the same set through their `icon-map.ts` files and are
  checked against `UiIconName` (`Record` in Vue, `satisfies` in Astro), so a
  missing or extra name fails `npm run check`.
- `UiIcon` is decorative by contract: it always renders `aria-hidden="true"`
  and `focusable="false"`. Put the accessible name on the control, or add an
  `sr-only` span next to the icon.
- Do not inline a new `<svg>` icon in a component. Add the name to
  `icon-names.ts` and both maps instead.
- An `.astro` file uses `components/ui/astro/UiIcon.astro`; a `.vue` file uses
  `components/ui/vue/UiIcon.vue`. Do not import one framework's Lucide package
  from the other framework.

### R-STYLE-06 — Resolve brand and technology marks from Simple Icons

Brand marks and technology marks come from Simple Icons, except custom marks
declared with `customIcon` and served from R2.

- `src/components/ui/brand-icons.ts` imports GitHub, Google and WhatsApp
  directly from the package. These are static, expected marks; do not add a
  generated file or a sync script for them.
- Technology marks are resolved at build time by
  `src/lib/server/techIcons.ts`: the technology `icon` key is normalized and
  searched against Simple Icons slugs and titles, taking the first scored
  match. The resolver has no per-key aliases. The build logs a warning when
  there is no match and an info line for fuzzy matches; a wrong or ambiguous
  mark belongs in `customIcon`, not in the resolver.
- `node`, `fish`, `jwt` and `playwright` are examples that use `customIcon`
  instead of a resolver exception. `playwright` has no Simple Icons mark;
  `node`, `fish` and `jwt` do, but their first normalized match is not the
  expected mark.
- `simple-icons` is a dependency because the build resolver and the brand
  module use it. Do not import `src/lib/server/techIcons.ts` from a client
  component; only the server build should load the resolver.
- `customIcon` is an optional lowercase relative path under `/images/` ending
  in `.svg`, and only Stack technologies use it. It takes precedence over
  `icon`. The build resolves it through `PUBLIC_MEDIA_URL`. The portfolio
  renders it as a CSS mask (`mask-image`) so it inherits `currentColor` and the
  stack tile's hover color. The mask uses the SVG alpha, so a custom mark
   renders monochrome; the dedicated media Worker sanitizes SVG and keeps a
  transparent background. The portfolio never inlines raw SVG markup.
- The build HEAD-checks every `customIcon`. A missing object, a non-SVG
  response, a CORS/network failure logs a warning and the tile falls back to
  the generic `FileCode2` icon; the library `icon` is not used as a substitute
  because the custom mark is authoritative.
- R2 convention: existing manual keys `images/tech-icons/<slug>.svg` and
  Worker uploads `images/tech-icons/<uuid>.svg`, `Content-Type:
  image/svg+xml`, `Cache-Control: public, max-age=31536000, immutable`; bucket
  CORS must allow `GET`/`HEAD` from the site origin.
- Simple Icons is CC0; brand marks remain trademarks of their respective
  owners.
- The old four-color Google exception no longer exists; Google is the
  monochrome Simple Icons brand mark.

For the operator workflow, see [guides/tech-icons.md](guides/tech-icons.md).

## 13. Accessibility

### R-A11Y-01 — Preserve keyboard access

Interactive controls must be reachable and operable by keyboard. The mobile
menu, skill tabs, project filters, skip link and theme controls are reference
cases.

### R-A11Y-02 — Manage focus deliberately

When a menu, tab panel or deep-linked card opens, move focus only when the
interaction requires it. Return focus to the trigger when closing a disclosure.

### R-A11Y-03 — Use semantic states

Use `aria-expanded`, `aria-selected`, `aria-pressed`, `aria-controls`,
`aria-current`, `aria-live` and `hidden` according to the widget's actual state.
Do not use ARIA to simulate a state the DOM does not have.

### R-A11Y-04 — Keep the skip link and one main target

Every page has one `main#main` and the global skip link targets it. Do not add a
second main landmark.

## 14. Testing and verification

### R-TEST-01 — Protect the boundary with architecture tests

When adding or changing an import boundary, provenance rule or hydration
guarantee, update `tests/architecture.test.ts`. The suite covers the islands
import boundary, the public content surfaces' client boundary (no `fetch`,
Firestore reads or public repository imports), the ban on `client:only` for
public `.astro` files and the hydration guarantees. `/admin/` is explicitly
excluded from the public content cases.

### R-TEST-02 — Verify the no-JavaScript HTML

Primary content must be present with JavaScript disabled and in the built HTML
source. `tests/browser.test.ts` checks articles, project cards, home sections,
the hero and the article outline without JavaScript, then reads the fixture
`dist/` to assert the public home anchors and article markup, that public pages
never ship `client:only`, and that every `<astro-island>` carries the `ssr`
attribute. `tests/rendering.test.ts` renders a hydrated public island with
`vue/server-renderer` and asserts its content props reach the initial HTML
without a loading state. The private `/admin/` output is excluded from these
public HTML checks (R-AUTH-05).

### R-TEST-03 — Verify interactions in a browser

Filters, deep links, theme persistence, locale navigation, keyboard controls and
progressive-enhancement scripts are browser tests, not unit tests.

### R-TEST-04 — Use the fixture build for browser verification

`npm run test:browser` builds with `CONTENT_SOURCE=fixture` and
`PUBLIC_MEDIA_URL`, then serves the result. That build is for verification only.

### R-TEST-05 — Run the full check before finishing

```sh
npm run verify
npm run test:browser
npm run build
npm run verify:dist
```

`npm run verify` runs `lint` (`scripts/check-conventions.mjs`), `check`, `test`,
`build:fixture`, all Workers' type-checks/builds, a non-blocking dependency
audit and a `dist/` scan for source maps, credential-like files and the public
HTML contract (`scanPublicHtml` in `scripts/release.mjs`, also reused by
`scripts/verify-deploy.mjs` for the real build). It is a dry-run-safe plan built
by `scripts/release.mjs`; inspect every task with `npm run plan`. Deployment and
live checks live in `docs/ops/release.md`.

`npm run build:fixture` is also useful when changing Astro routes or Vue SSR
output. `npm run build` requires real Firestore and R2 access. Never deploy a
fixture build.

## 15. Naming

| Kind | Convention | Example |
| --- | --- | --- |
| Vue component | PascalCase | `ProjectTile.vue` |
| Hydrated island entry | `*Island.vue` | `ProjectsIndexIsland.vue` |
| SSR-only island entry | `*Content.vue` | `ArticleContent.vue` |
| Composable | `use*` | `useRevealCycle` |
| Script module | kebab-case behaviour | `site-chrome.ts`, `article-navigation.ts` |
| Data attribute hook | kebab-case `data-*` | `data-copy-email`, `data-menu-toggle` |
| Storage key | `sl-` prefix | `sl-theme`, `sl-locale-scroll` |
| Anchor ID | domain prefix | `project-...`, `experience-...`, `review-...` |

### R-COPY-01 — Follow the Spanish interface copy standard

All Spanish interface copy, including the `/admin/` CMS and messages from
`src/lib/admin/`, MUST follow [copywriting.md](copywriting.md): concrete
dashboard tone, one terminology per concept, no implementation details or
vendor names, and no decorative or sensational lines. Saving and publishing
must stay explicitly separate in every label and status message.

## 16. Anti-patterns

- Exposing Firestore, R2, Cloudflare, Workers, APIs, environment variables,
  compilation, deployment or beacon behavior in user-facing admin copy.
- Using editorial taglines, decorative slashes or metaphorical headings in a
  dashboard panel instead of describing its content or action.
- Mixing `capítulo`/`sección`, `elegir`/`seleccionar` or
  `compilación`/`publicación` for the same concept, or implying that saving
  publishes immediately.
- Importing `components/home/vue/HeroSection.vue` directly from an `.astro`
  file instead of an island entry.
- Adding `client:load` to an article or blog index that has no interaction.
- Fetching Firestore from a Vue `onMounted`.
- Building a global Vue store to synchronise independent islands.
- Using `v-if` for published content that must be in the initial HTML.
- Adding a second `localStorage` key for the theme.
- Hard-coding `/en/...` links inside a Vue component instead of using `toHref`.
- Inlining a UI icon as `<svg>` instead of using `UiIcon`.
- Importing the server-only `src/lib/server/techIcons.ts` resolver from a client component.
- Adding a generated file or a sync script for brand marks that are imported directly from `simple-icons`.
- Storing raw SVG markup in Firestore or rendering it with `v-html` / `set:html`.
- Importing `@lucide/vue` from an `.astro` file or `@lucide/astro` from a `.vue` file.
- Hydrating a local section merely to animate it; use CSS or a script.
- Letting a static reveal script hide content inside `astro-island`.
- Storing absolute R2 URLs in Firestore.
- Publishing private review fields other than the intentionally public name, photo, roles and email.
- Letting the browser read or list reviews other than its own.
- Writing `approved: true` from client code.
- Importing the Firebase web SDK during SSR or from public content features.
- Statically importing the Firebase SDK, `src/lib/forms/` or EmailJS in the contact form; the repository and EmailJS load on submit.
- Making the contact name or email editable instead of reading them from the Google session.
- Rendering a stored contact message in the static site or logging its body.
- Loading EmailJS at page startup or sending the notification before Firestore confirms the write.
- Shipping the EmailJS private key or treating `PUBLIC_EMAILJS_*` values as secrets.
- Notifying again when a review is edited or approved, or logging notification payloads.
- Rendering visitor review text with `v-html`.
- Adding `/resenas/escribir/`, `/resenas/panel/`, `/en/reviews/write/`,
  `/en/reviews/panel/`, `/admin/` or another private route to the sitemap or
  treating it as indexable public content.
- Serializing private inbox, pending review or editorial data into the admin
  shell, or letting a browser without the `admin` claim query editorial data.
- Adding another Astro page route under `src/pages/admin/`, rendering admin UI,
  chrome, slots or `loadContent()` in `admin/index.astro`, using `Layout.astro`
  or public scripts there, or moving panel navigation out of Vue (R-ADMIN-01).
- Letting the admin panel imply that a save is live immediately or that
  publication requires a manual deployment; the Publisher Worker requests the
  build and Workers Builds remains the publication gate.
- Binding the static site Worker to R2, a Firebase service account or any other
  server credential.
- Changing the Astro redirect table without changing `public/_redirects`.
- Adding a public Firestore collection without adding it to the Publisher
  fingerprint.

## 17. Workers and publication

### R-WORKER-01 — Keep the static site assets-only

The site Worker uploads `dist/` and serves static assets. It has no R2 binding,
no Firebase service credential, no Cloudflare analytics API token and no
runtime application route. Media, publication and read-only traffic code lives
only in the independent `workers/media`, `workers/publisher` and
`workers/analytics` packages. `cloudflare.config.ts` is the site deploy contract.

### R-WORKER-02 — Publish through the Publisher Worker

A Firestore save is not a deployment. The Publisher cron fingerprints the public
collections plus approved reviews every ten minutes; **Publicar ahora** requests
the same rebuild immediately. Both paths call the Workers Builds Deploy Hook,
and Workers Builds remains the publication gate.

A manual publish reads the current fingerprint before triggering the build and
stores it with the request. This prevents the next cron run from queueing the
same change twice. If the fingerprint read fails, the build still runs and the
previous fingerprint remains, so the cron may retry. `GET /publish/status`
compares the stored fingerprint with a live read and returns `pendingChanges`
(`true`, `false` or `null` when unknown) so the dashboard never presents saved
changes as already published. The CMS prioritises **Publicar ahora** only when
that value is `true`; otherwise **Nuevo artículo** is the primary dashboard
action.

### R-WORKER-03 — Keep Worker credentials server-side

The media Worker uses an R2 binding; the Publisher Worker uses the shared
read-only service account; the Analytics Worker uses a read-only Cloudflare
Account Analytics API token. `DEPLOY_HOOK_URL`, `FIREBASE_CLIENT_EMAIL`,
`FIREBASE_PRIVATE_KEY` and `CF_ANALYTICS_API_TOKEN` are Worker secrets and never
enter the site bundle or a `PUBLIC_*` variable. The CMS origin allowlist is a
CORS restriction, not the authorization boundary. `workersDev` and Preview URLs
stay disabled for the administrative Workers.

### R-WORKER-04 — Keep Worker contracts covered

`workers/media`, `workers/publisher` and `workers/analytics` are type-checked
and built in CI. Endpoint, authentication, fingerprint, cron, Deploy Hook and
traffic aggregation changes require tests in
`tests/admin-media-worker.test.ts`, `tests/admin-media-auth.test.ts`,
`tests/publisher-worker.test.ts` or `tests/analytics-worker.test.ts`. Update the
Worker README, configuration and environment documentation in the same change.

### R-WORKER-05 — Cache hashed assets and report CSP violations

`public/_headers` serves `/_astro/*` and `/fonts/*` as immutable for one year.
The admin HTML keeps revalidation. The admin routes send
`Content-Security-Policy-Report-Only`; do not promote it to enforcement until a
real Google sign-in, Firestore read/write, R2 upload and publish run without
violations. A header change must be verified with `curl -I` after deployment,
not only in the repository.

## Appendix A — Canonical files

| Concern | File |
| --- | --- |
| Document shell and SEO | `src/layouts/Layout.astro` |
| Home composition | `src/components/home/astro/HomePage.astro` |
| Projects index | `src/components/projects/astro/ProjectsPage.astro` |
| Blog index and article routes | `src/components/blog/astro/BlogPage.astro`, `ArticlePage.astro` |
| Island context | `src/lib/withIslandContext.ts` |
| Surface context (public / preview capabilities) | `src/composables/useSurfaceContext.ts` |
| Route helpers | `src/data/paths.ts`, `src/router/astroRouter.ts` |
| Hash synchronisation | `src/router/scrollControl.ts` |
| Theme store | `src/stores/theme.ts` |
| Header and footer | `src/components/chrome/astro/` |
| Content loading | `src/lib/server/content.ts` |
| Structured data and social metadata | `src/lib/seo.ts` |
| Sitemap | `src/lib/sitemap.ts`, `src/pages/sitemap-0.xml.ts`, `src/pages/sitemap-index.xml.ts` |
| Schemas | `src/data/schemas/` |
| Section registry | `src/data/sections/definitions.ts` |
| Site settings | `src/data/schemas/siteSettings.ts` |
| Review contract and helpers | `src/data/reviews.ts`, `src/data/schemas/review.ts` |
| Review auth and repository | `src/lib/firebase/`, `src/lib/reviews/` |
| Contact contract, form and repository | `src/data/contact.ts`, `src/components/home/vue/ContactForm.vue`, `src/lib/forms/` |
| Shared Google session | `src/lib/auth/google.ts`, `src/composables/useGoogleSession.ts` |
| Email notifications | `src/lib/notifications/emailjs.ts` |
| Review pages and islands | `src/components/reviews/`, `src/components/islands/reviews/` |
| Admin SPA wrapper (Astro) | `src/pages/admin/index.astro`, `src/components/islands/admin/AdminIsland.vue` |
| Admin SPA application (Vue) | `src/components/admin/vue/AdminApp.vue`, `AdminWorkspace.vue` and the rest of `src/components/admin/` |
| Admin preview icon catalog | `src/pages/admin/tech-icons.json.ts` |
| Admin data and APIs | `src/lib/admin/` |
| Firestore security rules | `firestore.rules` |
| Relations and anchors | `src/data/relations.ts`, `src/data/anchors.ts` |
| Icon vocabulary and wrappers | `src/components/ui/icon-names.ts`, `src/components/ui/astro/`, `src/components/ui/vue/` |
| Brand and technology icons | `src/components/ui/brand-icons.ts`, `src/lib/server/techIcons.ts`, `src/components/ui/vue/TechIcon.vue` |
| Technology icon workflow | `docs/guides/tech-icons.md` |
| Client scripts | `src/scripts/` |
| Media Worker | `workers/media/` |
| Publisher Worker | `workers/publisher/` |
| Analytics Worker | `workers/analytics/` |
| Site deploy contract | `cloudflare.config.ts`, `scripts/verify-deploy.mjs`, `public/_headers`, `public/_redirects` |
| Consolidated release and verification | `scripts/release.mjs`, `docs/ops/release.md` |
| Operations runbooks | `docs/ops/` |
| Environment reference | `docs/reference/environment.md` |
| CI | `.github/workflows/ci.yml` |

## Appendix B — Browser contracts

| Contract | Value |
| --- | --- |
| Theme storage | `localStorage["sl-theme"]` |
| Theme DOM state | `<html data-theme="dark|light">` |
| Locale | `/` and `/en/...` |
| Locale scroll handoff | `sessionStorage["sl-locale-scroll"]` |
| Review draft | `sessionStorage["sl-review-draft"]` |
| Admin recovery draft | `localStorage["sl-admin-draft:v1:<collection>:<id\|new>"]` |
| Admin article history | `localStorage["sl-admin-article-history:v1:<articleId>"]` |
| Admin read messages | `localStorage["sl-admin-read-messages"]` |
| Section hash | `window.location.hash` |
| Theme toggle hook | `[data-theme-toggle]` |
| Mobile menu hook | `[data-menu-toggle]`, `#mobile-menu` |
| Copy email hook | `[data-copy-email]` |
| Article progress | `[data-reading-progress]` |
| Article outline | `[data-article-toc]` |
| Public hydrated islands | `astro-island[ssr]`, never `client="only"` |
| Public HTML contract scope | `dist/**/*.html` except `dist/admin/**` |
| Admin shell | one `astro-island[client="load"][ssr]` around `AdminIsland` |
| Admin SPA route state | `/admin/?modulo=…&id=…&nuevo=1&grupo=…` |

## Appendix C — Hydration matrix

| Surface | Entry | Directive |
| --- | --- | --- |
| Projects index | `ProjectsIndexIsland.vue` | `client:load` |
| Home projects | `ProjectsIsland.vue` | `client:visible` |
| Contact | `ContactIsland.vue` | `client:visible` |
| Home reviews | `TestimonialsContent.vue` | none |
| Reviews index | `ReviewsIndexContent.vue` | none |
| Review access | `ReviewsAccessIsland.vue` | `client:load` |
| Review panel | `ReviewPanelIsland.vue` | `client:load` |
| Admin SPA (Vue root) | `AdminIsland.vue` | `client:load` (single island for the whole panel) |
| Stack | `StackContent.vue` | none |
| Experience | `ExperienceContent.vue` | none |
| Education | `EducationContent.vue` | none |
| Certifications | `CertificationsContent.vue` | none |
| Blog teaser | `BlogContent.vue` | none |
| Blog index | `BlogIndexContent.vue` | none |
| Article | `ArticleContent.vue` | none |
