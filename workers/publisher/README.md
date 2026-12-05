# Portfolio Publisher Worker

Independent Cloudflare Worker that triggers the production rebuild when
editorial content changes. It never serves public pages and never receives an
R2 credential.

## Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | None | Liveness check without secrets |
| `POST` | `/publish` | Firebase ID token with `admin: true` | Queue a production build immediately |
| `GET` | `/publish/status` | Firebase ID token with `admin: true` | Read the last fingerprint and build request |

Every `POST /publish` is rate limited to one request per minute. A successful
response is `202 Accepted` and includes the Workers Builds `buildId` when
Cloudflare returns one.

## Cron

`*/10 * * * *` reads Firestore over REST with the shared read-only service
account. It fingerprints `updateTime` for:

- `siteSections`
- `authors`
- `stackGroups`
- `technologies`
- `experience`
- `projects`
- `education`
- `certifications`
- `articles`
- `reviews` where `approved == true`

`forms` and pending reviews are ignored because they cannot change public HTML.
The first run stores a baseline without building. When the fingerprint changes,
the Worker calls the Workers Builds Deploy Hook for `main`. Unchanged runs only
refresh `checkedAt`.

## Configuration

| Variable | Kind | Purpose |
| --- | --- | --- |
| `PUBLIC_FIREBASE_PROJECT_ID` | Build-time text | Project whose tokens are accepted and whose Firestore is read |
| `ALLOWED_ORIGINS` | Build-time text | Exact CMS origins, comma-separated |
| `PUBLISH_STATE_KV_ID` | Build-time text | KV namespace ID for the content fingerprint |
| `PUBLISH_WORKER_NAME` | Build-time text | Worker name; defaults to `portfolio-publisher` |
| `DEPLOY_HOOK_URL` | Runtime secret | Workers Builds Deploy Hook for `main` |
| `FIREBASE_CLIENT_EMAIL` | Runtime secret | Shared read-only service account email |
| `FIREBASE_PRIVATE_KEY` | Runtime secret | Shared read-only service account private key |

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
root `.env`. The Worker uses its `workers.dev` origin (`workersDev: true`) so
the browser preflight does not depend on a custom-domain route; the endpoint
still requires the administrator token and the origin allowlist.

After deployment, set `PUBLIC_PUBLISHER_API_URL` in the site build environment
to the Worker origin and rebuild the static site. The CMS button calls
`POST /publish` with the signed-in administrator's Firebase ID token.

## Security

- The Deploy Hook URL is a secret. Never ship it to the browser.
- The KV state contains a SHA-256 fingerprint and build timestamps, not content.
- Logs contain event names, UIDs and build IDs; they never contain document data
  or credentials.
- Rotate the service account key in Google Cloud and update this Worker and
  Workers Builds together.
