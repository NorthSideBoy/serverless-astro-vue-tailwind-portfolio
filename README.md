# Said Lucena — Portfolio

[![Site: northsideboy.dev](https://img.shields.io/badge/site-northsideboy.dev-00a8f4)](https://northsideboy.dev)
[![Astro](https://img.shields.io/badge/Astro-7-FF5D01?logo=astro&logoColor=white)](https://astro.build)
[![Vue](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)](https://vuejs.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Source code for [northsideboy.dev](https://northsideboy.dev), the professional
portfolio of Said Lucena (NorthSideBoy), a backend-leaning full-stack developer
based in Caracas. The site is bilingual (Spanish and English), statically
generated with Astro and Vue, and loads editorial content from Cloud Firestore
at build time.

Astro owns routing, layout, SEO and local content. Vue renders managed content
at build time and hydrates only the surfaces that need client state. Dynamic
media lives in Cloudflare R2 and the site deploys to Cloudflare Workers Static
Assets. There is no runtime content API and no client-side query for public
content.

## What's included

- Home page with sections for the hero, key figures, about, services, skills,
  stack, experience, projects, education, certifications, blog, reviews and
  contact.
- Projects index, blog with per-slug articles and review routes, with English
  counterparts under `/en/`.
- Editorial content validated with Zod and a reference graph across sections,
  experiences, projects and reviews.
- Astro-owned SEO: canonical URLs, `hreflang` alternates, Open Graph, JSON-LD,
  sitemap and robots.
- Contact and reviews with Google sign-in. Messages stay private; reviews
  publish only after moderation.
- Private CMS at `/admin/` with typed editors, public preview, on-demand
  publishing and traffic metrics.
- Dark and light themes, persisted language preference, keyboard navigation and
  reduced-motion support.
- Independent Workers for media, publishing and read-only analytics.
- Unit, contract, architecture and browser tests.

## How it works

Content is resolved before any page is written. `loadContent()` in
`src/lib/server/content.ts` reads the Firestore collections, validates every
document with Zod, checks cross-collection references, maps public models,
resolves R2 media paths and rejects any unresolved path.

- **Build:** public pages are static HTML with content already embedded.
  Production builds reuse one validated snapshot; development reads Firestore on
  every request.
- **Rendering:** Astro handles structure, metadata and local content
  (`src/data/content.ts`). Managed content uses SSR-only Vue entries;
  interactive surfaces are islands under `src/components/islands/` with the
  smallest `client:*` directive.
- **Browser:** the Firebase web SDK loads for Google sign-in, contact and
  reviews. The `/admin/` CMS talks to Firestore directly and relies on the
  `admin` claim and Firestore security rules.
- **Media and publishing:** Firestore stores relative paths and the build
  prepends `PUBLIC_MEDIA_URL`. The Publisher Worker detects changes and requests
  a Workers Builds deployment; saving to Firestore does not publish on its own.

For the full explanation and the rules that protect it, see
[docs/architecture.md](docs/architecture.md) and
[docs/conventions.md](docs/conventions.md).

## Stack

| Area | Technology |
| --- | --- |
| Site | Astro 7, Vue 3, Tailwind CSS 4, TypeScript 6 |
| Content | Cloud Firestore, Zod 4, firebase-admin |
| Media | Cloudflare R2 |
| Deployment | Cloudflare Workers Static Assets, Workers Builds |
| Workers | Cloudflare Workers and KV |
| Tests | Vitest 5, Playwright |
| Runtime | Node.js 26.13.x |
| Notifications | EmailJS (optional) |

## Quick start

### Prerequisites

- **Node.js 26.13.0** (`>=26.13.0 <27`). With [mise](https://mise.jdx.dev/):
  `mise install`.
- **npm**. The repository includes `package-lock.json`.
- A **Firebase project** with Cloud Firestore enabled.
- **Credentials to read Firestore at build time**: a service account or
  Application Default Credentials.
- A **public Cloudflare R2 bucket**, or any HTTPS media host.
- Optional: an **EmailJS** account for notifications.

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
> `npm run dev` and `npm run build` read Cloud Firestore. Without valid
> credentials, the build fails when content loads. `CONTENT_SOURCE=fixture` is
> the only way to build without Firestore, and that build must never be
> deployed.

The full variable contract lives in
[docs/reference/environment.md](docs/reference/environment.md). Development,
build, check and preview scripts load `.env` via
`node --env-file-if-exists=.env`; `astro.config.mjs` reads `SITE_URL` at
configuration time.

### Seed the fixed content

A new environment needs the section documents and the `siteSettings` singleton.
The seed is idempotent, validates every document and preserves existing copy:

```sh
npm run seed                        # dry-run: shows creates and changed keys
SEED_WRITE=1 npm run seed           # writes and saves a backup in .backups/
SEED_ROLLBACK=.backups/site-content-....json npm run seed
```

Pause the Publisher cron while migrating a live environment. See
[docs/ops/seed-and-migrations.md](docs/ops/seed-and-migrations.md).

### Run

```sh
npm run dev        # Astro dev server at http://localhost:4321 (reads Firestore per request)
npm run check      # Astro and TypeScript diagnostics
npm test           # unit and contract tests
npm run build      # production static build into dist/
```

## Commands

### Development and quality

| Command | What it does |
| --- | --- |
| `npm run dev` | Astro dev server with `.env`; reads Firestore per request |
| `npm run build` | Production static build into `dist/` |
| `npm run preview` | Serves the build locally |
| `npm run check` | Astro and TypeScript diagnostics |
| `npm run lint` | Convention checks from `scripts/check-conventions.mjs` |
| `npm test` | Vitest unit and contract tests, excluding browser tests |
| `npm run test:browser` | Builds the fixture site and runs Playwright |
| `npm run build:fixture` | Deterministic build with local fixtures; never deploy |

### Verification and deployment

| Command | What it does |
| --- | --- |
| `npm run verify` | Convention lint, check, tests, fixture build, Worker builds, dependency audit report and `dist/` scan |
| `npm run verify:fixture` | Scans an existing fixture build in `dist/` without rebuilding |
| `npm run verify:dist` | Rejects fixture builds, missing pages, source maps and credential-like files |
| `npm run plan` | Prints release plans without executing them; `npm run plan -- deploy:site` shows one task |
| `npm run status` | Verifies live headers, caching, admin headers, publisher and analytics health |
| `npm run seed` | Seeds or restores fixed site content |
| `npm run deploy:site` | Full site release: check, test, real build, `verify:dist` and `cf deploy ./dist` |
| `npm run deploy:workers` | Builds all Workers, then deploys media, publisher and analytics |

Individual Worker deploys are available as `npm run deploy:media`,
`npm run deploy:publisher` and `npm run deploy:analytics`. Full procedures, the
release checklist and rollback steps live in
[docs/ops/release.md](docs/ops/release.md).

Browser tests need Chromium once: `npx playwright install chromium`. Fixture
builds are for verification only and must never be deployed; `deploy:site` and
`verify:dist` reject them.

## Project structure

```text
src/
├── components/    feature components by layer (astro/, vue/, lib/); islands in islands/
├── data/          local content, Zod schemas and mappers
├── layouts/       document shell, metadata and SEO
├── lib/           content loading, Firebase, SEO and server/client helpers
├── pages/         Astro routes in Spanish and English, blog, reviews and admin
├── styles/        tokens and global styles
└── assets/        Vite-processed assets
workers/
├── media/         R2 management and CMS endpoints
├── publisher/     content fingerprint and build triggers
└── analytics/     read-only traffic metrics
docs/              architecture, conventions, guides and runbooks
scripts/           convention checks and release plans
tests/             unit, contract, architecture and browser tests
public/            static assets (favicon, fonts, og-default.png)
```

## Documentation

Start at [docs/README.md](docs/README.md): it holds the complete document map,
Diátaxis types and reading paths.

- **Understand the system:** [Architecture](docs/architecture.md),
  [Data model](docs/data-model.md), [Product](PRODUCT.md) and
  [Design system](DESIGN.md).
- **Change the site:** [Conventions](docs/conventions.md),
  [Adding a section](docs/guides/adding-a-section.md),
  [Section copy and site settings](docs/guides/section-copy.md),
  [Technology icons](docs/guides/tech-icons.md) and
  [Spanish interface copy standard](docs/copywriting.md).
- **Operate and publish:** [CMS](docs/admin.md),
  [Release and rollback](docs/ops/release.md),
  [Publishing content](docs/ops/publish.md), [Media](docs/ops/media.md),
  [Firestore rules](docs/ops/firestore-rules.md),
  [Seed and migrations](docs/ops/seed-and-migrations.md),
  [Incidents](docs/ops/incidents.md) and
  [Environment variables](docs/reference/environment.md).
- **Workers:** [Media](workers/media/README.md),
  [Publisher](workers/publisher/README.md),
  [Analytics](workers/analytics/README.md) and
  [components](src/components/README.md).

## Before changing code

Read [docs/conventions.md](docs/conventions.md). Rules use **MUST**, **MUST
NOT**, **SHOULD** and **MAY** with stable identifiers to cite in reviews and
commits. The highest-value invariants:

1. Astro imports Vue only from `src/components/islands/`; a `.vue` file never
   imports an `.astro` file.
2. Managed content is rendered by Vue during the build; hydration is opt-in
   with the smallest `client:*` directive.
3. Published content stays in the initial HTML; use `hidden`, not `v-if`.
4. Public content is never queried from Firestore in the browser, and server
   credentials never reach the client.
5. CMS preview behaviour goes through `useSurfaceContext`, never through admin
   imports in public views.
6. Media paths stay relative in Firestore. Saving to Firestore is not a
   deployment: the Publisher Worker requests the build, and Workers Builds
   remains the publication gate.

## License

The source code is released under the [MIT License](LICENSE).

Personal content, the CV, identity artwork, generated schematic plates,
photographs and third-party brand marks remain the property of their respective
owners. Simple Icons is CC0; the marks themselves are trademarks and are used
for identification only.
