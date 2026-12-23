# Environment variables reference

Contract for build, browser, Worker and deploy variables. See
[`.env.example`](../../.env.example) for inline documentation; keep it in sync
when adding variables.

`PUBLIC_*` values are compiled into the browser bundle. They are public by
design and must never contain a secret.

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `SITE_URL` | Build and Publisher Worker build | **Yes** | Final canonical domain for canonical URLs, `hreflang`, Open Graph and sitemap. The build fails without it. The Publisher Worker also uses it to read `/publish-manifest.json`. |
| `PUBLIC_MEDIA_URL` | Build and browser | **Yes** | Public HTTPS base URL for R2 media. The build fails if missing or non-HTTPS. |
| `PUBLIC_ADMIN_MEDIA_API_URL` | Browser | For CMS media management | HTTPS origin of the independently deployed media Worker. |
| `PUBLIC_PUBLISHER_API_URL` | Browser | For CMS publishing | HTTPS origin of the Publisher Worker (custom domain). |
| `PUBLIC_ANALYTICS_API_URL` | Browser | For CMS traffic module | HTTPS origin of the independently deployed analytics Worker (`https://analytics.northsideboy.dev`). |
| `FIREBASE_PROJECT_ID` | Build | Conditional | Firebase project for the Admin SDK. Defaults to `northsideboy-portfolio` if unset. |
| `FIREBASE_CLIENT_EMAIL` | Build and Publisher Worker secret | Conditional | Shared read-only service-account email. Must be set together with the private key; the build also needs it to write `publish-manifest.json`. |
| `FIREBASE_PRIVATE_KEY` | Build and Publisher Worker secret | Conditional | Shared service-account private key, with escaped `\n` newlines. |
| `PUBLIC_FIREBASE_API_KEY` | Browser | **Yes** | Public Firebase web configuration. |
| `PUBLIC_FIREBASE_AUTH_DOMAIN` | Browser | **Yes** | Public Firebase Auth domain. |
| `PUBLIC_FIREBASE_PROJECT_ID` | Browser, Media, Publisher and Analytics Worker build | **Yes** | Public Firebase project ID; fallback for the dedicated Worker project variables. |
| `PUBLIC_FIREBASE_APP_ID` | Browser | **Yes** | Public Firebase web app ID. |
| `PUBLIC_EMAILJS_PUBLIC_KEY` | Browser | Optional | EmailJS public key. |
| `PUBLIC_EMAILJS_SERVICE_ID` | Browser | Optional | EmailJS service ID. |
| `PUBLIC_EMAILJS_CONTACT_TEMPLATE_ID` | Browser | Optional | Contact notification template. |
| `PUBLIC_EMAILJS_REVIEW_TEMPLATE_ID` | Browser | Optional | Review notification template. |
| `R2_BUCKET` | Media Worker build | For CMS media management | Existing R2 bucket behind `PUBLIC_MEDIA_URL`; required to build/deploy the Worker. |
| `ADMIN_MEDIA_ALLOWED_ORIGINS` | Media Worker build | For CMS media management | Exact CMS origin(s) accepted by the Worker. Include the apex; add `www` only if it serves the CMS directly. Include `http://localhost:4321` only when local CMS access is required. |
| `ADMIN_MEDIA_ALLOW_LOCALHOST` | Media Worker build | No | Required to accept `http://localhost:4321`; local CMS requests can mutate production media. |
| `MEDIA_FIREBASE_PROJECT_ID` | Media Worker build | No | Dedicated Firebase project for token verification; falls back to `PUBLIC_FIREBASE_PROJECT_ID`. |
| `MEDIA_WORKER_NAME` | Media Worker build | No | Worker name. Defaults to `portfolio-admin-media`; must be unique in the account. |
| `ADMIN_MEDIA_HOSTNAME` | Media Worker build | No | Worker Custom Domain. Defaults to `admin-media.northsideboy.dev`. |
| `PUBLISH_WORKER_NAME` | Publisher Worker build | No | Worker name. Defaults to `portfolio-publisher`; must be unique in the account. |
| `PUBLISH_FIREBASE_PROJECT_ID` | Publisher Worker build | No | Overrides `PUBLIC_FIREBASE_PROJECT_ID` for the project whose tokens are accepted and whose Firestore is fingerprinted. |
| `ALLOWED_ORIGINS` | Publisher and Analytics Worker build | **Yes** | Exact CMS origins accepted by the administrative Workers. Use the canonical apex; add `www` only if it serves the CMS directly. Include `http://localhost:4321` only for local CMS development with the matching allow-localhost flag. |
| `PUBLISH_ALLOW_LOCALHOST` | Publisher Worker build | No | Set to `true` to accept localhost HTTP origins from `ALLOWED_ORIGINS`. Local publish actions target production. |
| `ANALYTICS_ALLOW_LOCALHOST` | Analytics Worker build | No | Set to `true` to accept localhost HTTP origins from `ALLOWED_ORIGINS`. Read-only analytics access. |
| `PUBLISH_STATE_KV_ID` | Publisher Worker build | **Yes** | KV namespace ID for the content fingerprint and last build state. |
| `DEPLOY_HOOK_URL` | Publisher Worker secret | **Yes** | Workers Builds Deploy Hook for `main`. Never expose it to the browser. |
| `ANALYTICS_WORKER_NAME` | Analytics Worker build | No | Worker name. Defaults to `portfolio-analytics`; must be unique in the account. |
| `ANALYTICS_HOSTNAME` | Analytics Worker build | No | Worker Custom Domain. Defaults to `analytics.northsideboy.dev`. |
| `ANALYTICS_FIREBASE_PROJECT_ID` | Analytics Worker build | No | Dedicated Firebase project for token verification; falls back to `PUBLIC_FIREBASE_PROJECT_ID`. |
| `CF_ACCOUNT_ID` | Analytics Worker build | **Yes** | Cloudflare account ID that owns the Web Analytics site. |
| `CF_SITE_TAG` | Analytics Worker build | **Yes** | Cloudflare Web Analytics site tag whose RUM events are queried. |
| `CF_SITE_HOST` | Analytics Worker build | No | Public hostname for edge traffic queries; defaults to `northsideboy.dev`. |
| `CF_ANALYTICS_API_TOKEN` | Analytics Worker secret | **Yes** | Cloudflare API token with **Account Analytics: Read**. Store only in `workers/analytics/.env.secrets` or the Worker secret; never expose it to the browser. |
| `SITE_WORKER_NAME` | Site deploy | No | Assets-only Worker name. Defaults to `northsideboy-portfolio-site`. |
| `SITE_WORKER_DOMAINS` | Site deploy | No | Comma-separated custom domains. Unset uses `northsideboy.dev,www.northsideboy.dev`; empty disables custom domains for a smoke test. |
| `SITE_WORKER_WORKERS_DEV` | Site deploy | No | Set to `true` to enable the temporary `workers.dev` URL during a pre-cutover smoke test. |
| `CONTENT_SOURCE` | Build | Test only | Set to `fixture` to build from local fixtures without Firestore. Never deploy that build. |
| `SKIP_MEDIA_CHECK` | Build | No | Emergency escape hatch for the R2 existence check. Do not use in normal production builds. |
| `SEED_WRITE`, `SEED_ROLLBACK` | Seed script | No | Write seeded content or restore a seed backup; see [../ops/seed-and-migrations.md](../ops/seed-and-migrations.md). |

## Credential notes

- **Server credentials never reach the browser.** The Admin SDK lives in
  `src/lib/server/` and is imported only during the build.
- **If the three `FIREBASE_*` values are absent**, the build falls back to
  Application Default Credentials.
- **If only one of `FIREBASE_CLIENT_EMAIL` or `FIREBASE_PRIVATE_KEY` is set**,
  the build throws an explicit error.
- **The four public Firebase values are required by any build that renders the
  contact island.** `npm run build:fixture` supplies placeholders.
- **A missing EmailJS value skips that notification.** Contact and review
  templates are configured independently.
- **The EmailJS private key is never used and must never be shipped.**
- **R2 S3 credentials are not needed anywhere.** The build reads only
  `PUBLIC_MEDIA_URL`; the media Worker uses an R2 binding and verifies the
  Firebase `admin` claim per request.
- **The Cloudflare analytics token stays in the Analytics Worker.** The browser
  only knows `PUBLIC_ANALYTICS_API_URL`; the Worker authenticates the admin
  Firebase ID token and queries Cloudflare with its own read-only token.

The public Firebase web configuration can be retrieved with:

```sh
npx firebase-tools apps:sdkconfig web
```

## Environment file loading

The development, build, check and preview scripts run through
`node --env-file-if-exists=.env`, so `.env` values reach `process.env` before
Astro starts. This matters because `astro.config.mjs` reads `SITE_URL` at
configuration time. The consolidated release script and worker npm scripts load
the same root `.env`; the Publisher and Analytics Worker deploys additionally
read their `workers/<name>/.env.secrets` files for runtime secrets.
