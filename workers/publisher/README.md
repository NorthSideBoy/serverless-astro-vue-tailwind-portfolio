# Portfolio Publisher Worker

Independent Cloudflare Worker that triggers the production rebuild when
editorial content changes. It never serves public pages and never receives an
R2 credential.

## Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | None | Liveness check without secrets |
| `POST` | `/publish` | Firebase ID token with `admin: true` | Queue a production build immediately |
| `GET` | `/publish/status` | Firebase ID token with `admin: true` | Read the last fingerprint, build request and live pending-change comparison |

Every `POST /publish` is rate limited to one request per minute. A successful
response is `202 Accepted` and includes the Workers Builds `buildId` when
Cloudflare returns one.

`GET /publish/status` also reads the live public fingerprint and returns
`pendingChanges: true` when saved content differs from the fingerprint stored
with the last build request, `false` when they match, and `null` when there is
no baseline yet or the live check fails. It also fetches
`${SITE_URL}/publish-manifest.json` and returns
`deployed: { status: 'current' | 'outdated' | 'unknown', fingerprint }` so the
CMS can confirm whether the deployed static site already serves the last
requested publication. `manualRetryAfterSeconds` reports the remaining manual
cooldown, including requests triggered by the cron. A fingerprint or manifest
failure never blocks the status response. The dashboard uses this to prioritise
**Nuevo artículo** when the site has no pending changes and **Publicar ahora**
when it does.

## Cron

`*/10 * * * *` reads Firestore over REST with the shared read-only service
account. It fingerprints `updateTime` for:

- `siteSettings`
- `siteSections`
- `stackGroups`
- `technologies`
- `experience`
- `projects`
- `education`
- `certifications`
- `articles`
- `reviews` where `approved == true`

`forms` and pending reviews are ignored because they cannot change public HTML.
The fingerprint still covers every document in the listed collections,
including draft articles and hidden records, so an edit that cannot change
public HTML can request a redundant build. Article fingerprints also include a
`scheduledFor` due/pending marker: when a scheduled article reaches its UTC date
the fingerprint changes even without a document edit, so the cron requests the
build that makes it public.

The first run stores a baseline without building. When the fingerprint changes,
the Worker calls the Workers Builds Deploy Hook for `main`. Unchanged runs only
refresh `checkedAt`. Every non-fixture production build writes
`publish-manifest.json` with the content fingerprint it deployed; the Worker
reads that manifest on status checks to confirm the public site matches the
last requested publication.

## Configuration

| Variable | Kind | Purpose |
| --- | --- | --- |
| `PUBLIC_FIREBASE_PROJECT_ID` | Build-time text | Fallback project whose tokens are accepted and whose Firestore is read |
| `PUBLISH_FIREBASE_PROJECT_ID` | Build-time text | Optional override for the project above |
| `ALLOWED_ORIGINS` | Build-time text | Exact CMS origins, comma-separated; may include `http://localhost:4321` when local development is allowed |
| `PUBLISH_ALLOW_LOCALHOST` | Build-time text | Set to `true` to accept localhost HTTP origins from `ALLOWED_ORIGINS` |
| `SITE_URL` | Build-time text | Canonical public site origin used to read `/publish-manifest.json` |
| `PUBLISH_STATE_KV_ID` | Build-time text | KV namespace ID for the content fingerprint |
| `PUBLISH_WORKER_NAME` | Build-time text | Worker name; defaults to `portfolio-publisher` |
| `DEPLOY_HOOK_URL` | Runtime secret | Workers Builds Deploy Hook for `main` |
| `FIREBASE_CLIENT_EMAIL` | Runtime secret | Shared read-only service account email |
| `FIREBASE_PRIVATE_KEY` | Runtime secret | Shared read-only service account private key |

The build config exposes the selected project to the Worker as
`FIREBASE_PROJECT_ID`. Set `PUBLISH_FIREBASE_PROJECT_ID` only when the Publisher
must read a different project from the public Firebase web configuration.

The Worker uses `roles/datastore.viewer` on `portfolio-content-reader` for the
cron. The admin endpoints verify Firebase ID tokens against the public JWKS;
they do not use the service account.

## Local validation

From this directory:

```sh
npm install
npm run check
npm run build
```

The root `.env` supplies the values above. `npm run dev` starts the Worker with
`cf dev`; Local Explorer can execute the cron handler manually.

## Deploy

Review the Worker name, hostname, KV namespace and allowed origins first:

```sh
npm run check
npm run build
npm run deploy
```

`npm run deploy` runs `cf deploy`. It reads
`workers/publisher/.env.secrets`, which must contain only `DEPLOY_HOOK_URL`,
`FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`; never point it at the full
root `.env`. The Worker serves the CMS API on its
`portfolio-publisher.northsideboy.dev` custom domain; `workersDev` and Preview
URLs are disabled.

After deployment, set `PUBLIC_PUBLISHER_API_URL` in the site build environment
to the Worker origin and rebuild the static site. The CMS button calls
`POST /publish` with the signed-in administrator's Firebase ID token.

A successful manual publish reads the current content fingerprint before
triggering the build and stores it with `lastReason: "manual"`. The next cron
run therefore does not queue the same change again. If the fingerprint read
fails, the build still runs and the previous fingerprint remains, so a later
cron run may retry.

## Security

- Local development from `http://localhost:4321` requires adding that origin to
  `ALLOWED_ORIGINS` and setting `PUBLISH_ALLOW_LOCALHOST=true`. The allowlist is
  only a browser/CORS restriction; local requests still require an administrator
  Firebase ID token and can trigger a real production build.
- The Deploy Hook URL is a secret. Never ship it to the browser.
- The KV state contains a SHA-256 fingerprint and build timestamps, not content.
- Logs contain event names, UIDs and build IDs; they never contain document data
  or credentials.
- Rotate the service account key in Google Cloud and update this Worker and
  Workers Builds together.
