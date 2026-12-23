# Portfolio Analytics Worker

Independent Cloudflare Worker that serves read-only traffic metrics to the
private CMS. It queries Cloudflare Web Analytics (RUM) and edge HTTP analytics
through the GraphQL Analytics API. The public site Worker stays assets-only and
never receives a Cloudflare API token.

## Endpoints

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | None | Liveness check without secrets |
| `GET` | `/analytics/traffic?range=7d\|30d\|90d` | Firebase ID token with `admin: true` | Aggregated visits, pages, sources, audience and edge traffic |

`range` defaults to `30d`. Response payloads use UTC calendar dates and
exclude `/admin` and `/cdn-cgi` paths. RUM queries exclude bots (`bot: 0`).
Visits and page views come from `rumPageloadEventsAdaptiveGroups`; requests,
bytes, response codes and verified bots come from `httpRequestsAdaptiveGroups`.
The Worker never logs tokens or upstream payloads.

## Configuration

`cloudflare.config.ts` reads these values at build/deploy time:

| Variable | Kind | Purpose |
| --- | --- | --- |
| `PUBLIC_FIREBASE_PROJECT_ID` | Build-time text | Fallback Firebase project whose tokens are accepted |
| `ANALYTICS_FIREBASE_PROJECT_ID` | Build-time text | Optional project override |
| `ALLOWED_ORIGINS` | Build-time text | Exact CMS origins, comma-separated; may include `http://localhost:4321` when local development is allowed |
| `ANALYTICS_ALLOW_LOCALHOST` | Build-time text | Set to `true` to accept localhost HTTP origins from `ALLOWED_ORIGINS` |
| `CF_ACCOUNT_ID` | Build-time text | Cloudflare account ID that owns the Web Analytics site |
| `CF_SITE_TAG` | Build-time text | Cloudflare Web Analytics site tag |
| `CF_SITE_HOST` | Build-time text | Public hostname for edge traffic; defaults to `northsideboy.dev` |
| `ANALYTICS_WORKER_NAME` | Build-time text | Worker name; defaults to `portfolio-analytics` |
| `ANALYTICS_HOSTNAME` | Build-time text | Custom Domain; defaults to `analytics.northsideboy.dev` |
| `CF_ANALYTICS_API_TOKEN` | Runtime secret | Cloudflare API token with **Account Analytics: Read** |

Create the API token in Cloudflare with only the Account Analytics read
permission. Store it in `workers/analytics/.env.secrets` for deployment or as a
Worker secret; it must never be placed in a `PUBLIC_*` variable or the site
bundle.

## Local validation

From this directory:

```sh
npm install
npm run check
npm run build
```

The root `.env` supplies the non-secret values above. `npm run dev` starts the
Worker with `cf dev`; local CMS requests still need an administrator Firebase
ID token.

## Deploy

```sh
npm run check
npm run build
npm run deploy
```

`npm run deploy` runs `cf deploy --secrets-file .env.secrets`. The Worker serves
the CMS on its `analytics.northsideboy.dev` custom domain; `workersDev` and
Preview URLs are disabled.

After deployment, set `PUBLIC_ANALYTICS_API_URL` to the Worker origin in the
site build environment and rebuild the static site so the admin bundle points
at it. The CMS calls `GET /analytics/traffic` with the signed-in
administrator's Firebase ID token.

## Security

- Local development from `http://localhost:4321` requires adding that origin to
  `ALLOWED_ORIGINS` and setting `ANALYTICS_ALLOW_LOCALHOST=true`. The allowlist
  is only a browser/CORS restriction; every request still requires an
  administrator Firebase ID token.
- The Cloudflare API token is read-only and scoped to the analytics API.
- The Worker verifies Firebase ID tokens and the server-assigned `admin: true`
  claim on every traffic request; the origin allowlist is only a browser/CORS
  restriction.
- No R2, Firestore, Publisher or Firebase service-account credentials are bound
  to this Worker.
- Logs contain event names, UIDs, ranges and error codes, never credentials or
  raw analytics payloads.
