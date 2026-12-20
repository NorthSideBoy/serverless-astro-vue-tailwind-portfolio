# Manage media

How dynamic media reaches the public site and how to upload, rename, replace,
delete and restore objects safely. For the HTTP API and Worker configuration see
[../../workers/media/README.md](../../workers/media/README.md). For CMS screens
see [../admin.md](../admin.md).

## Static assets versus dynamic media

- Static assets stay in the repository: `src/assets/` is processed by Vite;
  `public/` is copied as-is (`/favicon.svg`, `/favicon.ico`,
  `/og-default.png`).
- `public/images/` and `public/files/` are reserved for dynamic media and
  **must not exist**. The build fails if they appear.
- Dynamic media lives in Cloudflare R2 and is referenced from Firestore with
  relative paths such as `/images/projects/example-dark.png`,
  `/files/articles/example.pdf` or `/files/said-lucena-cv.pdf`.

The build prepends `PUBLIC_MEDIA_URL` to every relative path. Never store
absolute R2 URLs in Firestore. Changing the media domain only requires updating
`PUBLIC_MEDIA_URL`.

## Build-time verification

The production build:

1. writes `.astro/media-manifest.json`, copied to `dist/media-manifest.json`,
   with every public R2 path used;
2. sends a `HEAD` request for each public media path and fails if an object is
   missing or unreachable;
3. logs a warning and falls back to the generic `FileCode2` icon for a missing or
   invalid custom technology icon.

`SKIP_MEDIA_CHECK=1` exists only as an emergency escape hatch. Do not use it in
normal production builds. Publish the manifest next to the static site so
operators can compare the deployed set with the current Firestore graph before
deleting media.

## Upload and change media in the CMS

Open `/admin/` → **Almacenamiento** or a media field in an editor.

- **Upload:** staged and previewed in the browser before uploading through the
  media Worker. The Worker validates the type and sanitizes SVG files.
- **Rename or replace:** the Worker copies/writes a new key and rewrites
  Firestore references. The previous R2 object is never deleted automatically;
  remove it only after the next static deployment.
- **Unlink:** clearing a media field in Firestore never deletes the old object.
- **Delete:** the Worker checks current Firestore references first, fails closed
  if Firestore is unavailable, and moves the object to `trash/`. The bucket
  lifecycle rule removes `trash/` after 30 days.
- **Restore / Discard:** **Papelera** restores an entry while the original path
  is free, or deletes it permanently with **Descartar**. Discard cannot be
  undone.

Wait for a new public deployment before deleting objects that the previous
build still serves.

## Technology icons

Custom technology marks follow the same R2 workflow and an additional
convention:

```text
Key:            images/tech-icons/<slug>.svg (manual) or <uuid>.svg (Worker)
Content-Type:   image/svg+xml
Cache-Control:  public, max-age=31536000, immutable
CORS:           GET and HEAD from the site origin
```

The SVG must have a transparent background, a `0 0 24 24` viewBox, and no
scripts, `foreignObject`, event attributes or external references. `customIcon`
takes precedence over the library `icon`; if it fails the tile falls back to the
generic icon rather than substituting the library mark. The full operator
workflow is in [../guides/tech-icons.md](../guides/tech-icons.md).

## Deploy the media Worker

From the repository root:

```sh
npm run deploy:media            # verifies, builds and deploys the Media Worker
npm run deploy:workers          # verifies/builds both Workers, then deploys both
```

Or from `workers/media/` directly:

```sh
npm run check
npm run build
npm run deploy                  # cf deploy --no-provision
```

`cloudflare.config.ts` binds the Worker to the existing R2 bucket. Production
uses `admin-media.northsideboy.dev`; there is no staging environment. See
[../../workers/media/README.md](../../workers/media/README.md) for environment
variables and safety rules.
