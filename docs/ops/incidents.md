# Troubleshoot and recover from incidents

Diagnostic table and recovery procedures for the site, its build pipeline, the
Publisher Worker, the media Worker and the Analytics Worker. For task
procedures see the other documents in this directory.

## Symptom table

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `SITE_URL is required` | Missing environment value | Set `SITE_URL` in `.env` and the build environment. |
| `PUBLIC_MEDIA_URL is required` | Missing media base URL | Set an HTTPS media URL. |
| `PUBLIC_MEDIA_URL must use HTTPS` | Non-HTTPS value | Use `https://...`. |
| `Missing or unreachable R2 media objects` | Public media path missing or R2 unreachable | Upload/fix the listed paths, or use `SKIP_MEDIA_CHECK=1` only for an emergency build. |
| `Firestore collection X is empty` | Missing editorial content | Seed the collection, or use `CONTENT_SOURCE=fixture` for tests only. |
| `public/images is reserved...` | Local dynamic media directory | Remove `public/images` and `public/files`; put static files elsewhere. |
| `Content graph is invalid` | Broken relation, duplicate order or missing section | Read the listed issues; each line names the document and field. |
| `document id does not match data.id` | Firestore ID differs from `id` or is not a UUID | Make them identical UUIDs. |
| `Missing public Firebase configuration` | `PUBLIC_FIREBASE_*` absent | Fill all four values, or use `build:fixture` for verification. |
| `FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be set together` | Half-configured service account | Set both, or neither for ADC. |
| Publisher build asks for `PUBLIC_FIREBASE_PROJECT_ID` | Neither project variable set | Set `PUBLISH_FIREBASE_PROJECT_ID` or the public Firebase project value. |
| Build succeeds but no articles appear | All articles draft or untranslated | Use `status: 'published'` and add a translation. |
| A review is not visible | Not approved, or no rebuild | Set `approved: true` and press **Publicar ahora**; cron requests a build within ten minutes. |
| A saved content change is not visible | Cron has not run or Deploy Hook failed | Check `GET /publish/status`, Publisher Worker logs and Workers Builds history. |
| Publish button reports a configuration error | `PUBLIC_PUBLISHER_API_URL` missing from build | Set it in Workers Builds, rebuild and deploy the site. |
| Métricas traffic section reports missing configuration | `PUBLIC_ANALYTICS_API_URL` missing from build or Worker config incomplete | Set the build URL, check the Analytics Worker secrets, rebuild and deploy the site. |
| Métricas traffic section reports Cloudflare unavailable | Analytics Worker upstream query failed | Check Analytics Worker logs, Cloudflare Analytics API status and API token permissions; retry from the module. |
| Local CMS requests fail with a CORS 204 error | `http://localhost:4321` is not in `ALLOWED_ORIGINS` or the allow-localhost flag is off on the deployed Worker | Add the origin, set `ANALYTICS_ALLOW_LOCALHOST=true` and `PUBLISH_ALLOW_LOCALHOST=true`, and redeploy both Workers. |
| Métricas traffic shows zero or fewer page views than expected | Beacon blocked, EU `lite` rule, admin path filtered or range boundary | Compare with the edge section and Cloudflare Web Analytics dashboard; adjust the RUM rule if needed. |
| Workers Builds deploy fails | Missing build variable, bad credentials or `verify:dist` rejection | Read the build log, fix the environment or content, retry. |
| Google sign-in popup fails | Missing authorized domain, blocked popup or COOP | Add the domain, allow popups, use `same-origin-allow-popups`. |
| Contact message saved but no email | EmailJS missing, origin blocked or send skipped | Check EmailJS variables, allowed origins, template IDs and spam. |
| Tech tile shows generic file icon | Missing or invalid `customIcon` | Check build warning, R2 key, `Content-Type`, CORS and object existence. |
| Wrong technology mark | Resolver fuzzy match | Add a sanitized `customIcon`; do not add a resolver alias. |
| Browser tests cannot launch Chromium | Playwright browser not installed | `npx playwright install chromium`. |
| Node version error | Node outside `>=26.13.0 <27` | `mise install` or switch to Node 26.13. |

## Saved content is not public

1. Call `GET /publish/status` (through the CMS or with an admin Firebase ID
   token). Check `pendingChanges`, `state.lastBuildAt`, `state.lastBuildId`.
2. Check Publisher Worker logs for `publish_fingerprint_failed`,
   `publish_trigger_failed` or `publish_state_write_failed`.
3. Check Workers Builds history for the build triggered by the cron or
   **Publicar ahora**.
4. If the Deploy Hook failed, fix `DEPLOY_HOOK_URL` or Workers Builds and press
   **Publicar ahora** again after the one-minute cooldown.
5. If Workers Builds fails, read the build log: often a broken content graph,
   missing R2 media or missing build variable. The previous Worker version
   continues serving traffic.

## Publisher Worker outage

- `GET /health` returning non-200 means the Worker or route is unavailable.
  Check the Cloudflare deployment history and roll back to the previous Worker
  version if the latest deploy broke it.
- If KV is unavailable, `/publish` returns `503 STATE_UNAVAILABLE`. Restore the
  KV binding; the fingerprint baseline may be re-created by the next cron run
  (first run stores a baseline without building).
- If the cron is not requesting builds, verify the scheduled trigger and the
  shared read-only service account secrets in the Worker.

## Bad deployment

1. Restore the last known good Worker version in **Workers & Pages →
   northsideboy-portfolio-site → Deployments**; this does not change Firestore.
2. If the pipeline is unavailable, deploy the last known good commit manually
   as described in [release.md](release.md#rollback).
3. For editorial mistakes, restore the document from backup and request a new
   build.

## Analytics Worker failures

- `/analytics/traffic` requires a Firebase ID token with `admin: true`; a `401`
  means the session expired or the claim is missing. `403` means the panel
  origin is not in `ALLOWED_ORIGINS`. Local development origins must also be
  enabled with `ANALYTICS_ALLOW_LOCALHOST=true` before deploying the Worker.
- `503 ANALYTICS_NOT_CONFIGURED` means `CF_ACCOUNT_ID`, `CF_SITE_TAG`,
  `FIREBASE_PROJECT_ID` or the `CF_ANALYTICS_API_TOKEN` secret is missing in the
  deployed Worker.
- `502 ANALYTICS_UPSTREAM_FAILED` means the GraphQL Analytics API failed. Check
  Worker logs for `analytics_upstream_failed`, verify the token still has
  **Account Analytics: Read** and that the Web Analytics site tag matches
  `CF_SITE_TAG`.
- The token is read-only and only lives in the Analytics Worker. Rotate it in
  Cloudflare and update `workers/analytics/.env.secrets` or the Worker secret
  if it is exposed; never add it to the site build environment.
- The module filters `/admin` and `/cdn-cgi` and excludes RUM bots. Cloudflare
  aggregates older Web Analytics data, so small ranges may differ slightly from
  the dashboard.

## Media Worker failures

- Every media request requires a Firebase ID token with `admin: true`; an
  origin allowlist mismatch returns a CORS error in the browser, not an
  authorization bypass.
- Logs are structured JSON. Monitor `media_error` entries in Workers Logs.
- If upload/rename/replace fails, check the R2 binding points to the existing
  bucket and that `PUBLIC_ADMIN_MEDIA_API_URL` matches the deployed Worker
  origin.
- Rename and replace keep the previous object until you remove it after the new
  static deployment. Deleting an object moves it to `trash/`, not immediately
  permanent; restore or discard it from **Papelera**.
- Reference checks fail closed when Firestore is unavailable: retry when
  Firestore is reachable rather than bypassing the check.
