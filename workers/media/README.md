# portfolio-admin-media

Cloudflare Worker that manages the public R2 media bucket for the portfolio CMS.
It is an independent deployable inside this repository; the static Astro site
never receives an R2 binding or S3 credential.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/assets` | List folders and objects under `images/` or `files/` |
| `POST` | `/assets` | Legacy scoped upload (`X-Media-Scope`) |
| `POST` | `/assets/upload` | Upload into an explicit prefix and optional readable name |
| `POST` | `/assets/rename` | Copy to a new key and rewrite Firestore references |
| `POST` | `/assets/replace` | Write a versioned key and rewrite Firestore references |
| `POST` | `/assets/restore` | Restore an object from `trash/` |
| `POST` | `/assets/discard` | Permanently delete an object from `trash/` |
| `DELETE` | `/assets` | Move an unreferenced object to `trash/` |

Every request requires a Firebase ID token with `admin: true`; the origin
allowlist is an additional browser restriction, not the authorization boundary.

## Local commands

From `workers/media/`:

```sh
npm install
npm run check
npm run build
npm run deploy
```

`npm run deploy` uses `cf deploy --no-provision`. Review the bucket and account
before deploying. The config's R2 binding must point to the **existing** bucket;
`--no-provision` prevents accidentally provisioning a new one.

## Environment

`cloudflare.config.ts` reads these values at build/deploy time:

| Variable | Purpose |
| --- | --- |
| `R2_BUCKET` | Existing bucket behind `PUBLIC_MEDIA_URL` |
| `PUBLIC_FIREBASE_PROJECT_ID` | Fallback Firebase project for token verification |
| `MEDIA_FIREBASE_PROJECT_ID` | Optional dedicated project override |
| `ADMIN_MEDIA_ALLOWED_ORIGINS` | Exact CMS origins, comma-separated; include `http://localhost:4321` only when needed |
| `ADMIN_MEDIA_ALLOW_LOCALHOST` | Required to accept `http://localhost:4321` |
| `MEDIA_WORKER_NAME` | Worker name; defaults to `portfolio-admin-media` |
| `ADMIN_MEDIA_HOSTNAME` | Custom Domain; defaults to `admin-media.northsideboy.dev` |

For staging, change all four identity values (`MEDIA_WORKER_NAME`,
`ADMIN_MEDIA_HOSTNAME`, `R2_BUCKET`, `ADMIN_MEDIA_ALLOWED_ORIGINS`) so a staging
deploy cannot overwrite production.

## Safety rules

- Human-readable keys use `Cache-Control: public, max-age=0, must-revalidate`.
  Content-addressed/UUID keys use `immutable`.
- Rename and replace never delete the previous key. Delete it after the next
  static deployment.
- Delete moves an object to `trash/`; it is not immediately permanent. The
  bucket lifecycle rule removes `trash/` after 30 days. Discard deletes the
  trash object immediately and cannot be undone.
- Reference checks fail closed when Firestore is unavailable.
- Logs are structured JSON; enable Workers Logs/Traces in `cloudflare.config.ts`
  (already enabled) and monitor `media_error` entries.
