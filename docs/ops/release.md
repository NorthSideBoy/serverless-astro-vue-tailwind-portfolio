# Release, verification and rollback

How to verify, deploy and roll back the static site and its three independent
Workers. For security boundaries see [../conventions.md](../conventions.md) and
[../architecture.md](../architecture.md); for environment values see
[../reference/environment.md](../reference/environment.md).

## Prerequisites

- Node.js `26.13.0` (`mise install`).
- A populated `.env` with real Firestore credentials, `SITE_URL`,
  `PUBLIC_MEDIA_URL`, public Firebase values and the Cloudflare Worker build
  values.
- `workers/publisher/.env.secrets` with `DEPLOY_HOOK_URL`,
  `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` for Publisher deploys.
- `workers/analytics/.env.secrets` with `CF_ANALYTICS_API_TOKEN` (Account
  Analytics: Read) for Analytics Worker deploys.
- An authenticated Cloudflare CLI session for `./node_modules/.bin/cf`.
- Review the applicable items in the [release checklist](#release-checklist).

## Commands

| Command | What it does |
| --- | --- |
| `npm run plan` | Prints every release plan without credentials or side effects; `npm run plan -- deploy:site` prints one task |
| `npm run verify` | Convention lint, `check`, unit/contract tests, fixture build, type-check and build of all Workers, dependency audit report, and a `dist/` scan for source maps, credential-like files and the public HTML contract (`scanPublicHtml`, `/admin/` excluded) |
| `npm run verify:fixture` | Scans the existing fixture `dist/` for source maps, credential-like files and the public HTML contract when the build has already run |
| `npm run lint` | Runs the repository convention checks in `scripts/check-conventions.mjs` |
| `npm run verify:dist` | Validates the existing `dist/` artifact before deployment |
| `npm run test:browser` | Builds the fixture site, then runs the Playwright suite |
| `npm run status` | Checks the live site, headers, hashed-asset caching, admin headers, publisher `/health` and analytics `/health` |
| `npm run deploy:site` | Full safe site release: `check`, `test`, real `build`, `verify:dist`, then `cf deploy ./dist` |
| `npm run deploy:media` | Type-checks, builds and deploys only the Media Worker |
| `npm run deploy:publisher` | Type-checks, builds and deploys only the Publisher Worker |
| `npm run deploy:analytics` | Type-checks, builds and deploys only the Analytics Worker |
| `npm run deploy:workers` | Type-checks and builds all Workers, then deploys media → publisher → analytics |

The dependency audit inside `verify` is deliberately **report-only**: it prints
vulnerabilities but does not block the release. Review the output and fix or
track findings separately.

Browser tests are separate because they need Chromium:

```sh
npx playwright install chromium   # once
npm run test:browser
```

Never deploy a fixture build. `deploy:site` refuses one, and `verify:dist`
rejects one as well. `verify` leaves a fixture build in `dist/`; run
`npm run build` or `npm run deploy:site` before any manual upload.

## Deploy the static site

Production is served by Cloudflare Workers Static Assets:

- Site Worker: `northsideboy-portfolio-site`, assets-only.
- Canonical host: `https://northsideboy.dev`.
- A Cloudflare zone Redirect Rule (`Portfolio redirects` ruleset) sends
  `www.northsideboy.dev` to the apex with a 301 and preserves path and query.
- `public/_headers` owns security headers, the admin `X-Robots-Tag`, immutable
  caching for `/_astro/*` and `/fonts/*`, and the admin
  `Content-Security-Policy-Report-Only`.
- `public/_redirects` is the production source of truth for legacy redirects;
  `astro.config.mjs` mirrors the same table for development.
- There is no staging environment. Workers Builds and every deployed Worker
  target production.

Deploy the site with:

```sh
npm run deploy:site
```

That command runs `npm run check`, `npm test`, `npm run build`,
`npm run verify:dist` and finally `cf deploy ./dist` against the assets-only
Worker. To run the steps separately:

```sh
npm run build
npm run verify:dist
node --env-file-if-exists=.env ./node_modules/.bin/cf deploy ./dist
```

`verify:dist` rejects fixture builds, missing pages, missing redirects,
credential-like files, exposed source maps, test hosts in `robots.txt` or
sitemaps, and violations of the public HTML contract (`client:only`, an
`<astro-island>` without `ssr` or missing public home anchors, with `/admin/`
excluded).

### Workers Builds and CI/CD

The production branch is `main`.

- `.github/workflows/ci.yml` runs the convention lint, site checks, unit tests,
  fixture build, `verify:fixture`, browser tests with Chromium, `npm run plan`,
  and the media, publisher and analytics Worker type-checks and builds.
- Cloudflare Workers Builds owns the production deploy:
  - Build command: `npm run check && npm test && npm run build`.
  - Deploy command: `npm run verify:dist && npx cf deploy ./dist --force`.
- The shared read-only service account `portfolio-content-reader` supplies
  `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY` to the build.
- A Workers Builds Deploy Hook for `main` is stored only in the Publisher Worker
  as the `DEPLOY_HOOK_URL` secret.

## Deploy the Workers

```sh
npm run deploy:workers   # all Workers, media first
npm run deploy:media     # only the Media Worker
npm run deploy:publisher # only the Publisher Worker
npm run deploy:analytics # only the Analytics Worker
```

Each command verifies and builds the affected Worker before deploying it. The
root scripts invoke the package scripts:

- Media Worker: `npm run deploy --prefix workers/media` (`cf deploy
  --no-provision`).
- Publisher Worker: `npm run deploy --prefix workers/publisher` (reads
  `workers/publisher/.env.secrets`).
- Analytics Worker: `npm run deploy --prefix workers/analytics` (reads
  `workers/analytics/.env.secrets` and uses the `analytics.northsideboy.dev`
  custom domain).

See [../../workers/media/README.md](../../workers/media/README.md),
[../../workers/publisher/README.md](../../workers/publisher/README.md) and
[../../workers/analytics/README.md](../../workers/analytics/README.md) for
configuration and endpoint contracts.

After changing a Worker domain or the site build variables, set the matching
`PUBLIC_*` value in Workers Builds and rebuild the static site.

## Live status checks

```sh
npm run status
```

The command verifies at runtime (not only in source):

- `SITE_URL` is HTTPS and the home page responds successfully.
- `X-Content-Type-Options: nosniff`, `Referrer-Policy` and
  `Permissions-Policy` are present. Missing HSTS is reported as a warning.
- A hashed `/_astro/*` asset is served with one-year immutable caching.
- `/admin/` sends `X-Robots-Tag: noindex` and a CSP header. A report-only CSP is
  reported as a warning until it is promoted.
- The Publisher `/health` endpoint reports `ok: true` when
  `PUBLIC_PUBLISHER_API_URL` is configured.
- The Analytics `/health` endpoint reports `ok: true` when
  `PUBLIC_ANALYTICS_API_URL` is configured.

Do not promote the admin CSP to enforcement until a real Google sign-in,
Firestore write, R2 upload and publish run pass without violations, then verify
the deployed headers with `curl -I`.

## Release checklist

- [ ] `SITE_URL` is the canonical apex `https://northsideboy.dev`, not a host that redirects elsewhere.
- [ ] `PUBLIC_MEDIA_URL` is HTTPS and reachable.
- [ ] The shared `portfolio-content-reader` service account is available to Workers Builds and the Publisher Worker.
- [ ] Public Firebase values belong to the production project.
- [ ] Authorized domains include `northsideboy.dev`, `www.northsideboy.dev` and `localhost`.
- [ ] Firestore Rules are deployed (see [firestore-rules.md](firestore-rules.md)).
- [ ] The media Worker is deployed from a reviewed branch/tag against the existing R2 bucket, its custom domain resolves with a valid certificate, and its origin allowlist contains the canonical apex CMS origin.
- [ ] The media Worker has Workers Logs, traces and issues enabled; `trash/` has a 30-day lifecycle rule; `r2.dev` is disabled.
- [ ] The Cloudflare zone uses minimum TLS 1.2, SSL `strict`, Always Use HTTPS and HSTS; the R2 Custom Domain uses minimum TLS 1.2.
- [ ] `PUBLIC_ADMIN_MEDIA_API_URL`, `PUBLIC_PUBLISHER_API_URL` and `PUBLIC_ANALYTICS_API_URL` point to the production Workers in the build environment.
- [ ] The Analytics Worker is deployed on `analytics.northsideboy.dev`, its Cloudflare API token has only Account Analytics: Read, and its origin allowlist matches the CMS origin. If local CMS development calls the deployed Workers, `http://localhost:4321` is allowlisted with `ANALYTICS_ALLOW_LOCALHOST=true` (Analytics) and `PUBLISH_ALLOW_LOCALHOST=true` (Publisher).
- [ ] EmailJS origin and recipient are configured, if notifications are enabled; the origin includes the apex.
- [ ] `npm run verify` and `npm run test:browser` pass.
- [ ] `npm run build` succeeds against real content and R2 media.
- [ ] `npm run verify:dist` succeeds and the build is not a fixture build.
- [ ] `dist/media-manifest.json` exists and matches the deployed media.
- [ ] The Cloudflare Redirect Rule sends `www` to the apex with a 301.
- [ ] The site Worker serves the legacy `_redirects` 301s; `/proyectos` returns 307 to `/proyectos/`.
- [ ] `/admin/` serves only a neutral noindex login shell; `X-Robots-Tag` is present.
- [ ] Workers Builds is connected to `main`, build/deploy commands are set and the Deploy Hook exists.
- [ ] The Publisher Worker KV, cron, `/publish` and `/publish/status` are deployed.
- [ ] The Firestore Rules include the `admin` claim checks and the authorized account has the server-assigned claim.
- [ ] The previous Worker version is documented for rollback.

## Rollback

There is no runtime application state to roll back. Cloudflare keeps every
deployed Worker version; restore the last known good one from **Workers & Pages →
northsideboy-portfolio-site → Deployments** if a deployment is wrong. Rolling
back the Worker does not change Firestore.

If the build pipeline is unavailable, deploy the last known good commit
manually:

```sh
git checkout <good-commit>
npm ci
npm run check
npm test
npm run build
npm run verify:dist
node --env-file-if-exists=.env ./node_modules/.bin/cf deploy ./dist
```

Firestore changes remain independent of the deployed HTML. To roll back
editorial content, restore the affected documents from the editorial backup or
a Firestore backup, then press **Publicar ahora** or let the Publisher cron
request the build. The Publisher KV stores only the content fingerprint and
build timestamps; it is not a content backup.

Workers can also be rolled back from their Cloudflare deployment history. If the
media or publisher Worker is misbehaving, see [incidents.md](incidents.md).
