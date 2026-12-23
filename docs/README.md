# Engineering Documentation

This directory explains how the portfolio is built, operated and changed without
breaking its rendering boundary.

## Audience

The documents are written for:

- maintainers of this repository;
- AI coding agents working on the codebase;
- contributors who already know Astro and Vue and need the project-specific rules.

They assume familiarity with components, props, static generation and the
browser DOM. They do not teach Astro or Vue.

## Document map

| Document | Diátaxis type | Use it when |
| --- | --- | --- |
| [architecture.md](architecture.md) | Explanation | You need to understand why the site is split between Astro and Vue, how content reaches the HTML, or how islands communicate. |
| [data-model.md](data-model.md) | Reference | You need the Firestore schema v2, UUID identity, relations, access patterns or migration commands. |
| [reference/environment.md](reference/environment.md) | Reference | You need the contract for build, browser, Worker and deploy environment variables. |
| [conventions.md](conventions.md) | Reference | You need the normative rule for a file, component, hydration directive, script, data contract, Worker or test. |
| [copywriting.md](copywriting.md) | Reference | You need the Spanish interface copy standard: tone, terminology, forbidden implementation details and message patterns. |
| [admin.md](admin.md) | How-to / Reference | You are editing content, moderating reviews, managing media or working on the private CMS. |
| [guides/adding-a-section.md](guides/adding-a-section.md) | How-to | You are adding or changing a section and need the end-to-end recipe. |
| [guides/section-copy.md](guides/section-copy.md) | How-to | You are editing section copy, site settings or migrating legacy content. |
| [guides/tech-icons.md](guides/tech-icons.md) | How-to | You are adding, changing or debugging a technology mark. |
| [ops/release.md](ops/release.md) | How-to | You are verifying, deploying or rolling back the site and Workers. |
| [ops/publish.md](ops/publish.md) | How-to | You need to publish saved content, request a build or moderate reviews. |
| [ops/media.md](ops/media.md) | How-to | You are uploading, renaming, deleting or restoring R2 media and icons. |
| [ops/firestore-rules.md](ops/firestore-rules.md) | How-to | You are changing, deploying or rolling back Firestore rules or hardening the project. |
| [ops/seed-and-migrations.md](ops/seed-and-migrations.md) | How-to | You are seeding fixed content, restoring backups or running data migrations. |
| [ops/incidents.md](ops/incidents.md) | How-to | A build, publication, Worker, media, auth or test failure needs diagnosis. |

Supporting context:

- [../README.md](../README.md) — quick start, commands and documentation index.
- [../PRODUCT.md](../PRODUCT.md) — product scope, audiences and constraints.
- [../DESIGN.md](../DESIGN.md) — visual system and design rules.
- [../src/components/README.md](../src/components/README.md) — short component-layout guide that points back here.
- [../workers/media/README.md](../workers/media/README.md) — media Worker endpoints, configuration and safety rules.
- [../workers/publisher/README.md](../workers/publisher/README.md) — Publisher endpoints, cron, fingerprint and deployment.
- [../workers/analytics/README.md](../workers/analytics/README.md) — read-only traffic Worker endpoints, token scope and configuration.

## Recommended reading paths

- **New to the repository:** `architecture.md` → `conventions.md` → `guides/adding-a-section.md`.
- **Adding a section:** `guides/adding-a-section.md` → the relevant rules in `conventions.md`.
- **Reviewing a change:** `conventions.md` → `tests/architecture.test.ts` and `tests/browser.test.ts`.
- **Changing hydration or state:** the island, surface-context and state sections of `conventions.md`, then `architecture.md` for the rationale.
- **Operating the CMS or publishing:** `admin.md` → `ops/publish.md` → `ops/incidents.md`.
- **Releasing or recovering service:** `ops/release.md` → `ops/incidents.md` → the Worker READMEs.

## Source of truth

The current working tree is the source of truth. The documents describe the
implemented architecture, not an aspirational one.

The boundary is also enforced by code and checked by documentation tests:

- `tests/architecture.test.ts` checks the Astro/Vue import boundary, provenance
  split, surface-context providers and admin isolation.
- `tests/surface-context.test.ts` checks public defaults and preview capability
  disabling.
- `tests/docs-links.test.ts` checks that relative documentation links resolve.
- `tests/reviews.test.ts` checks the review schema, public projection, draft
  validation and Firebase error mapping.
- `tests/contact.test.ts` checks the contact schema, limits, session identity
  and rules alignment.
- `tests/notifications.test.ts` checks the notification payloads and that the
  EmailJS SDK loads dynamically without exposing the private key.
- `tests/browser.test.ts` checks the server-rendered HTML, hydration, deep
  links, theme persistence, keyboard behaviour, locale navigation and review
  shells.
- `tests/islands.test.ts` checks per-island context and slot forwarding.
- `tests/admin.test.ts` checks the administrative document validation and
  content-graph protection used before direct Firestore writes.
- `tests/admin-ui.test.ts` checks the CMS factories, collection routing,
  readable validation copy, health snapshot, public preview mapping and block
  catalog.
- `tests/publisher-worker.test.ts` checks the Publisher token boundary, content
  fingerprint, cron trigger, manual publish state and Deploy Hook handling.
- `tests/analytics-worker.test.ts` checks the Analytics Worker token boundary,
  GraphQL traffic query, aggregation and upstream failures.
- `tests/admin-traffic.test.ts` checks traffic payload validation and the admin
  formatting helpers.
- `tests/release-plan.test.ts` checks the consolidated release plan and live
  header rules.
- `tests/admin-media-worker.test.ts` checks media Worker authorization, listing,
  upload, rename/replace and trash operations.

`PRODUCT.md` and `DESIGN.md` remain the source of truth for product and visual
decisions. Engineering documents link to them instead of copying them.

## Vocabulary

- **Local content** — copy and data that live in the repository, mainly
  `src/data/content.ts`.
- **Managed content** — editorial records loaded from Firestore during the
  build, plus approved visitor reviews.
- **Astro shell** — routes, layout, metadata and page composition rendered by
  Astro.
- **Visitor review** — a Google-authenticated submission stored at
  a `reviews/{uuid}` document with `approved: false` until moderation.
- **Auth island** — a hydrated Vue entry that lazily loads the Firebase web SDK
  for sign-in and the owner-only review document.
- **Island entry** — a Vue component under `src/components/islands/` that an
  Astro file is allowed to import.
- **SSR-only entry** — an island entry rendered to HTML at build time with no
  `client:*` directive.
- **Hydrated island** — an island entry with a `client:*` directive that boots
  Vue in the browser.
- **Surface context** — the injected contract (`useSurfaceContext`) that tells
  shared views whether they run on the public site or in the isolated CMS
  preview, and which capabilities (auth, reveal) are enabled.
- **Provenance** — where the content comes from: local files or Firestore.
- **Publisher Worker** — independent Worker that fingerprints public Firestore
  collections and approved reviews, then requests a Workers Builds deployment.
- **Media Worker** — independent Worker that manages the public R2 bucket with
  the administrator claim.
- **Analytics Worker** — read-only independent Worker that verifies the
  administrator claim and queries Cloudflare Web Analytics and edge HTTP
  traffic metrics for the CMS Métricas module.
- **Publication gate** — Workers Builds. A Firestore save requests a build; it
  does not deploy the site by itself.

## Maintenance rule

When a boundary changes, update the code, the relevant document and the test
that protects it in the same change. A convention that cannot be enforced by a
test should still have a concrete file example and a stated rationale.

## CMS boundary

The CMS at `/admin/` is a Vue editorial workbench that talks to Firestore
directly. Firestore Rules grant editorial reads, writes and private message
reads only to the server-assigned `admin` claim; no service credential reaches
the browser. The interface is organized around a work dashboard, collection
lists, typed editors and an in-app public preview. Publishing is on demand
through **Publicar ahora** and automatic through the Publisher Worker, which
requests a Workers Builds deployment. See [admin.md](admin.md),
[architecture.md](architecture.md#cms-and-publication-pipeline)
and [conventions.md](conventions.md#r-auth-05--gate-administrative-data-with-the-admin-claim).
