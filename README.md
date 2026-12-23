# Said Lucena — Portfolio

[![Astro](https://img.shields.io/badge/Astro-7-FF5D01?logo=astro&logoColor=white)](https://astro.build)
[![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Node.js](https://img.shields.io/badge/Node.js-26-5FA04E?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A bilingual, statically generated engineering portfolio for **Said Lucena
(NorthSideBoy)**, a backend-leaning full-stack developer based in Caracas,
Venezuela.

Astro owns routing, layout, SEO and locally authored content. Vue renders
editorial content managed in Cloud Firestore during the build and hydrates only
the surfaces that need client state. Dynamic media is served from Cloudflare R2;
the repository keeps only static assets. The browser talks to Firebase for two
narrow purposes: one authenticated contact message and one owner-scoped visitor
review. There is no runtime content API and no client-side query for public
content; independent admin Workers handle media, publication and read-only traffic analytics.

![Said Lucena — portfolio social card](public/og-default.png)

## Quick start

### Prerequisites

- **Node.js 26.13.0** (`>=26.13.0 <27`). With [mise](https://mise.jdx.dev/):
  `mise install`.
- **npm** (the repository commits `package-lock.json`).
- A **Firebase project** with Cloud Firestore enabled.
- **Credentials to read Firestore at build time**: a service account or
  Application Default Credentials.
- A **public Cloudflare R2 bucket** (or any HTTPS media host) for dynamic media.
- Optional: **EmailJS** account for notifications.

### Install and configure

```sh
npm install
cp .env.example .env
```

Fill `.env` with at least:

```dotenv
SITE_URL=http://localhost:4321
PUBLIC_MEDIA_URL=https://media.example.com
PUBLIC_FIREBASE_API_KEY=...
PUBLIC_FIREBASE_AUTH_DOMAIN=...
PUBLIC_FIREBASE_PROJECT_ID=...
PUBLIC_FIREBASE_APP_ID=...
```

Provide Firestore credentials with `FIREBASE_PROJECT_ID`,
`FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`, or use Application Default
Credentials:

```sh
gcloud auth application-default login
```

> [!IMPORTANT]
> Development and production builds read Cloud Firestore. Without valid
> credentials, `npm run dev` and `npm run build` fail when content is loaded.
> `CONTENT_SOURCE=fixture` is the only way to build without Firestore, and that
> build must never be deployed.

The full variable contract lives in
[`docs/reference/environment.md`](docs/reference/environment.md). Development,
build, check and preview scripts load `.env` through
`node --env-file-if-exists=.env`; `astro.config.mjs` reads `SITE_URL` at
configuration time.

### Seed the fixed site content

A new environment needs the section documents and the `siteSettings` singleton.
The seed is idempotent, validates every document and preserves existing copy:

```sh
npm run seed                        # dry-run: shows creates and changed keys
SEED_WRITE=1 npm run seed           # writes and saves a backup in .backups/
SEED_ROLLBACK=.backups/site-content-....json npm run seed
```

Pause the Publisher cron while migrating a live environment. See
[`docs/ops/seed-and-migrations.md`](docs/ops/seed-and-migrations.md).

### Run

```sh
npm run dev        # Astro dev server at http://localhost:4321 (reads Firestore per request)
npm run check      # Astro and TypeScript diagnostics
npm test           # Unit and contract tests
npm run build      # Production static build into dist/
```

## Documentation map

Start at [`docs/README.md`](docs/README.md) for the audience, Diátaxis map and
reading paths.

| Need | Document |
| --- | --- |
| Understand the architecture and rendering model | [`docs/architecture.md`](docs/architecture.md) |
| Look up a normative rule | [`docs/conventions.md`](docs/conventions.md) |
| Firestore schema, relations and access patterns | [`docs/data-model.md`](docs/data-model.md) |
| Environment variables and credential rules | [`docs/reference/environment.md`](docs/reference/environment.md) |
| Edit content, moderate reviews, manage media | [`docs/admin.md`](docs/admin.md) |
| Add or change a section | [`docs/guides/adding-a-section.md`](docs/guides/adding-a-section.md) |
| Edit section copy or site settings | [`docs/guides/section-copy.md`](docs/guides/section-copy.md) |
| Add or debug a technology icon | [`docs/guides/tech-icons.md`](docs/guides/tech-icons.md) |
| Verify, deploy and roll back | [`docs/ops/release.md`](docs/ops/release.md) |
| Publish content or request a build | [`docs/ops/publish.md`](docs/ops/publish.md) |
| Manage R2 media and trash | [`docs/ops/media.md`](docs/ops/media.md) |
| Change and deploy Firestore rules | [`docs/ops/firestore-rules.md`](docs/ops/firestore-rules.md) |
| Seed and migrate content | [`docs/ops/seed-and-migrations.md`](docs/ops/seed-and-migrations.md) |
| Troubleshoot failures and incidents | [`docs/ops/incidents.md`](docs/ops/incidents.md) |
| Media Worker API | [`workers/media/README.md`](workers/media/README.md) |
| Publisher Worker API and cron | [`workers/publisher/README.md`](workers/publisher/README.md) |
| Analytics Worker API | [`workers/analytics/README.md`](workers/analytics/README.md) |
| Component layout rules | [`src/components/README.md`](src/components/README.md) |
| Product scope and visual system | [`PRODUCT.md`](PRODUCT.md), [`DESIGN.md`](DESIGN.md) |

## Commands

| Script | What it does |
| --- | --- |
| `npm run dev` | Astro dev server with `.env`; reads Firestore per request |
| `npm run build` | Production static build into `dist/` |
| `npm run preview` | Serves the built site locally |
| `npm run lint` | Convention checks from `scripts/check-conventions.mjs` |
| `npm run check` | Astro and TypeScript diagnostics |
| `npm test` | Vitest unit and contract tests, excluding browser tests |
| `npm run test:browser` | Builds the fixture site, then runs Playwright tests |
| `npm run build:fixture` | Deterministic build with local fixtures; never deploy it |
| `npm run verify` | Convention lint, check, tests, fixture build, Worker builds, dependency audit report and `dist/` scan |
| `npm run verify:fixture` | Scans an existing fixture build `dist/` without rebuilding |
| `npm run verify:dist` | Rejects fixture builds, missing pages, source maps and credential-like files |
| `npm run plan` | Prints the release plans without executing them; `npm run plan -- deploy:site` for one task |
| `npm run status` | Verifies live headers, caching, admin headers, publisher and analytics health |
| `npm run seed` | Seed or restore fixed site content |
| `npm run deploy:site` | Full safe site release: check, test, real build, `verify:dist`, then `cf deploy ./dist` |
| `npm run deploy:media` | Checks, builds and deploys only the Media Worker |
| `npm run deploy:publisher` | Checks, builds and deploys only the Publisher Worker |
| `npm run deploy:analytics` | Checks, builds and deploys only the Analytics Worker |
| `npm run deploy:workers` | Verifies and builds all Workers, then deploys media, publisher and analytics |

## Verification and release

Inspect a task first, then run it:

```sh
npm run plan
npm run plan -- deploy:site
npm run verify
npm run test:browser
npm run deploy:site
npm run deploy:workers
npm run status
```

Fixture builds are for verification only and must never be deployed
(`deploy:site` and `verify:dist` refuse them). Browser tests need Chromium
once: `npx playwright install chromium`.

Production deploys through Cloudflare Workers Builds; detailed procedures,
the release checklist, rollback steps and incident recovery live in
[`docs/ops/release.md`](docs/ops/release.md) and
[`docs/ops/incidents.md`](docs/ops/incidents.md).

## Before changing code

Read [`docs/conventions.md`](docs/conventions.md). It uses **MUST**, **MUST
NOT**, **SHOULD** and **MAY** deliberately, and every rule has a stable
identifier to cite in reviews and commits. The highest-value invariants:

1. Astro imports Vue only from `src/components/islands/`; a `.vue` file never
   imports an `.astro` file.
2. Managed content is rendered by Vue during the build; hydration is opt-in
   with the smallest `client:*` directive.
3. Published content stays in the initial HTML; use `hidden`, not `v-if`.
4. Public content is never fetched from Firestore in the browser.
5. Preview-only behaviour goes through `useSurfaceContext`, never through
   admin imports in public views.
6. Media paths stay relative in Firestore; credentials never reach the browser.
7. A Firestore save is not a deployment: the Publisher Worker requests the
   build and Workers Builds remains the publication gate.

## Project status and non-goals

Implemented: static bilingual portfolio, build-time Firestore content with Zod
and graph validation, Astro-owned SEO/JSON-LD/sitemap, SSR-only Vue entries for
managed content, hydrated islands for projects/contact/reviews, Google-authenticated
contact and owner-scoped reviews, best-effort EmailJS notifications, private CMS
at `/admin/`, independent media, Publisher and read-only Analytics Workers,
Cloudflare Web Analytics traffic in the CMS Métricas module (vue-chartjs),
Cloudflare Workers Static Assets deployment, R2 media resolution, dark/light
themes, reduced motion, keyboard access and
unit/contract/architecture/browser tests.

Not implemented (do not describe as available): App Check enforcement and
visitor-write rate limiting, Google Analytics/GA4, custom analytics events or
UTM campaigns, newsletter or marketing automation, English CV, automated
accessibility certification, automatic social posting or scheduled editorial
campaigns.

## License

The source code is released under the [MIT License](LICENSE).

Personal content, the CV, identity artwork, generated schematic plates,
photographs and third-party brand marks remain the property of their respective
owners. Simple Icons is CC0; the marks themselves are trademarks. Technology
marks are used for identification only.
