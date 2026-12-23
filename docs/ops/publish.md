# Publish content

How a saved Firestore change becomes public HTML, how to request a build
manually, and how to diagnose a pending publication. For Worker endpoints and
internals see [../../workers/publisher/README.md](../../workers/publisher/README.md).

## How publication works

A Firestore save is **not** a deployment. The build is the publication gate:

1. An editor saves a document in `/admin/` (or Firestore Console).
2. The Publisher Worker cron (`*/10 * * * *`) fingerprints `updateTime` for
   `siteSettings`, `siteSections`, `stackGroups`, `technologies`, `experience`,
   `projects`, `education`, `certifications`, `articles`, and approved
   `reviews` where `approved == true`.
3. When the fingerprint changes, the Worker calls the Workers Builds Deploy Hook
   for `main`. The first cron run only stores a baseline.
4. Workers Builds runs `npm run check && npm test && npm run build`, then
   `npm run verify:dist && npx cf deploy ./dist --force`. The production build
   writes `dist/publish-manifest.json` with the content fingerprint it deployed.
5. The new static HTML is served by Cloudflare Workers Static Assets. The
   Publisher Worker reads `publish-manifest.json` on status checks to confirm
   whether the deployed site matches the last requested publication.

`forms` and pending reviews do not trigger builds because they cannot change
public HTML. Draft articles and hidden records are still in the fingerprint, so
an edit that cannot change public HTML may request a redundant build. A
`scheduledFor` article changes the fingerprint when its UTC date arrives.

## Request a build immediately

In `/admin/`, press **Publicar ahora**. The CMS calls `POST /publish` on the
Publisher Worker with the signed-in administrator's Firebase ID token.

- Manual requests are rate limited to one per minute.
- A successful manual publish reads the current fingerprint before triggering and
  stores it, so the next cron run does not queue the same build again.
- If the fingerprint read fails, the build still runs and the previous
  fingerprint remains; the cron may retry.
- There is no `POST /publish` without an `admin` claim token.

The dashboard uses `GET /publish/status` to decide whether **Publicar ahora** or
**Nuevo artículo** is the primary action. `pendingChanges` is `true` when saved
content differs from the stored fingerprint, `false` when they match, and `null`
when there is no baseline or the live check failed. `deployed` reports whether
the public manifest matches the stored fingerprint (`current`), still serves a
different build (`outdated`), or could not be read (`unknown`). The panel only
shows **Sin cambios pendientes** as published on the public site when
`deployed.status` is `current`; a publication that stays `outdated` after the
request window is presented as not applied so a failed build is visible.
`manualRetryAfterSeconds` disables **Publicar ahora** with a countdown while
the Worker cooldown from a recent manual or automatic request is still active;
every publish attempt refreshes the status response even when it is rejected
with `429`, so the displayed timestamp always matches the stored
`lastBuildAt`.

## Moderate a visitor review

1. Open `/admin/` and sign in with the authorized Google account. The Firestore
   Console remains an operational fallback.
2. Open **Reseñas**, inspect the author, email, roles, quote and relations.
3. Approve the review and use **Ordenar aprobadas** to position it.
4. Press **Publicar ahora**, or wait up to ten minutes for the cron to request
   the build. The build validates the content graph before publishing.
5. Verify the review on the home, project and experience surfaces.

Approval is asynchronous with respect to the static site: nothing appears until
the next successful build. A failed build leaves the previous Worker version
serving traffic.

Before large content changes, download an editorial backup from **Resumen** in
the admin panel.

## Verify a publication

1. Check `GET /publish/status` (through the CMS or with an admin token). Read
   `pendingChanges`, `state.fingerprint`, `state.lastBuildAt`, `state.lastBuildId`
   and `state.lastReason`.
2. Check the Publisher Worker logs for `publish_request`,
   `publish_fingerprint_failed`, `publish_trigger_failed` and
   `publish_state_write_failed` events.
3. Check Workers Builds history for the triggered build result.
4. If the build succeeded but the page looks stale, verify the deployed Worker
   version and CDN cache headers.

If a saved change is not visible, use [incidents.md](incidents.md). The
Publisher KV stores only the fingerprint and timestamps, not content: it is not
a backup.
