# Administrative CMS

The private `/admin/` surface is an editorial workbench for the Firestore content
that feeds the static portfolio. It is not a public page, not a publishing
service and not a second design system.

## Boundaries

- Astro prerenders a neutral, `noindex, nofollow, noarchive` shell
  (`src/pages/admin/index.astro`). It contains no user, message or editorial
  data.
- `src/components/islands/admin/AdminIsland.vue` hydrates one Vue application
  with `withIslandContext`, so the public preferences and UI primitives remain
  available.
- Google sign-in is only a session. The panel checks the server-assigned
  `admin` claim before reading or writing. Firestore Rules are the security
  boundary.
- Firestore is accessed directly from the browser through
  `src/lib/admin/repository.ts`. No Admin SDK or service credential reaches the
  client.
- Publishing is explicit or content-triggered. The CMS can save, validate,
  download a backup and request an immediate production build; the Publisher
  Worker also requests one when public Firestore content changes. The build
  remains the final content gate.
- Traffic metrics come from the read-only Analytics Worker
  (`workers/analytics/`). The browser never receives a Cloudflare API token or
  a Firebase service credential.

## Information architecture

The drawer opens with two primary entries together — **Tablero** and
**Métricas** — followed by five navigation groups:

- **Bandeja:** Reseñas and Mensajes.
- **Contenido:** Artículos, Proyectos, Experiencia, Educación and
  Certificaciones.
- **Stack:** Tecnologías and Grupos del stack.
- **Página:** Inicio (fixed chapter copy) and Ajustes (identity, contact,
  social links, article author, footer and default SEO).
- **Sistema:** Almacenamiento.

`?modulo=<key>` selects a module and `?id=<record>` deep-links a record.
`&nuevo=1` opens a blank editor for a creatable collection. The sidebar,
command palette (`Ctrl/Cmd + K`), record lists and review queue all use the same
history state, so browser navigation and copied links work.

### Tablero

The overview derives work from the loaded content graph and does not invent
analytics; measured traffic lives in the separate **Métricas** module, next to
Tablero in the drawer. It shows:

- Pending reviews, draft articles, unread private messages and schema-invalid
  documents.
- A **Requiere atención** queue with links to the affected module or record.
- A publication checklist: moderation, schema validity and translation
  completeness.
- A private editorial backup download and the **Publicar ahora** action.
- Recently updated published articles and quick links.

The “unread messages” count is local to the browser. It is stored in
`localStorage["sl-admin-read-messages"]`; Firestore messages are never edited
in place, and the administrator may erase them with an audit record.

### Lists

Each collection uses a dense list with:

- Search across the document, including translation titles and article text.
- Status, visibility, locale, type and stack filters where they apply.
- Status badges, secondary metadata and relationship/feature chips.
- Deep-linked rows and empty states that distinguish an empty collection from
  filters with no matches. Creation stays in the list header.
- **Cambiar orden** for every collection with a publication order. It stays
  visible with a single record and opens the shared dialog, which explains that
  there is nothing to move yet. The button is disabled while the editor has
  unsaved changes; save or discard first.

`siteSections` is fixed: its thirteen documents can be edited but not created or
deleted. **Sitio → Ajustes** edits the single `siteSettings` document
(identity, contact, social links, article author, footer and default SEO).
Reviews and private messages have dedicated views instead of the generic
editor.

### Métricas

**Métricas**, next to Tablero in the drawer (`?modulo=metricas`), shows real
traffic from Cloudflare Web Analytics and Cloudflare's edge HTTP analytics. Old
`?modulo=trafico` links
are normalized to `?modulo=metricas`. The **Actualizar** action refreshes
traffic. The module is read-only and loads only when opened.

- Range selector inside the section: **7, 30 or 90 days** (UTC calendar dates,
  including today).
- Summary plate: **Visitas** (page views that are direct or come from another
  site, Cloudflare's definition), **Páginas vistas** (page loads measured by
  the beacon), **Solicitudes HTTP** (real requests at the edge, excluding
  `/admin` and `/cdn-cgi`) and **Ancho de banda** (edge response bytes).
- **Evolución diaria**: line chart of page views and visits per day, rendered
  with `vue-chartjs` (Chart.js) using the admin theme tokens. It respects
  `prefers-reduced-motion`, updates when the theme changes, and includes a
  tabular daily view for accessibility.
- **Páginas más vistas**: public paths ordered by page views, with share bars;
  paths open in a new tab.
- **Origen del tráfico**: direct visits and external referrer hosts (internal
  navigation is excluded).
- **Audiencia**: countries, devices and browsers by page views.
- **Tráfico en el edge**: HTTP errors (4xx/5xx), verified bots, and responses
  by status code. The edge counts real requests even when an adblocker prevents
  the Web Analytics beacon from loading.
- RUM metrics exclude bots (`bot: 0`) and `/admin` plus `/cdn-cgi` paths.
  Cloudflare retains Web Analytics data for six months and samples older
  aggregations; the module labels the data source and generation time instead
  of implying exact visitor identity or business metrics.
- States cover missing `PUBLIC_ANALYTICS_API_URL`, unauthenticated/expired
  sessions, upstream failures with retry, and an empty range. A failure never
  shows invented or cached example numbers.

### Almacenamiento

**Sistema → Almacenamiento** is a file explorer for the two public R2 roots,
`images/` and `files/`. R2 has no real folders: the view navigates key prefixes
with breadcrumbs, search and pagination. It can:

- Upload PNG, JPEG, WebP, AVIF, SVG or PDF files (10 MB maximum) into the
  current folder or a typed subfolder, with a readable name when desired. At
  the root, the upload dialog asks for Imágenes or Documentos.
- Preview images and PDFs, copy the stored path and open the public URL.
- Rename a file. The Worker copies the object to the new key. If the file is
  referenced by current Firestore documents, it updates those references before
  reporting success. The previous key is always retained for the deployed site;
  remove it after the next deployment.
- Replace a file. A new versioned key invalidates the immutable public cache;
  referenced records are updated to the new path. The previous object is always
  retained; the dialog shows the current and the new version side by side.
- Delete only unreferenced objects. The reference check fails closed when
  Firestore cannot be read completely, and the error lists the content that
  blocks deletion by name. Deletion moves the object to `trash/`, where the
  bucket lifecycle removes it after 30 days.

Reference rewrites are individual Firestore patches with an update-time
precondition, not a multi-document transaction. If one fails, both R2 objects
remain and the operation reports the partial result. Editing an approved
review's editorial photo still returns the review to pending. After the next
build and deployment, remove any retained previous object from the explorer.

## Editors

`AdminEditorShell.vue` owns the shared editor state: injected reactive draft,
dirty tracking, validation, local recovery and version history, preview, save,
delete and advanced JSON. Editors and shared fields mutate the injected draft
model or emit updated values instead of mutating props (R-VUE-02), and the
extracted dialogs under `dialogs/` keep the shell focused on orchestration.
Each collection has a typed editor under
`src/components/admin/vue/editors/` built from shared fields under
`fields/`.

### Shared field behaviour

- **Field requirements** use `*` for required values and `(opcional)` for
  optional ones. Controls have accessible descriptions for these rules.
  Conditional requirements follow the current selection.
- **Localized fields** edit one language at a time. A single switch in the
  editor header controls every localized field and the preview; switching it
  never discards the other language. A hidden language with validation errors
  shows a dot and a count on the switch, and saving the document switches to
  the first invalid language before focusing the field. A one-language field
  deletes the empty locale instead of storing `''`, because the schema accepts
  a missing translation but rejects an empty string. A two-language field keeps
  the empty value so validation can point at the missing side.
- **Articles** use the same switch for their translations. The cover alt text,
  excerpt, category and blocks follow the active translation; the translation
  panel still offers create, copy and remove actions. The chosen language lasts
  while the panel stays open in the current tab; it is not written to Firestore
  or to persistent storage.
- **Month and year ranges** mark the start as required and the end as optional.
  The end field stays visible; switching on **Trabajo aquí actualmente** or
  **En curso** stores `null`, disables **Fin** and shows **Sin fecha de fin**.
  Switching it off restores the current date and focuses the end selector.
  Date errors target the affected control.
- **Date selectors** use the shared Flowbite calendar (`AdminDatePicker`). The
  trigger shows a numeric slash format (`YYYY`, `YYYY/MM` or `YYYY/MM/DD`) with
  a calendar icon; the popup keeps Flowbite keyboard navigation, marks today
  and the selected day, and respects the field precision. Certification,
  project and experience months remain stored as `YYYY-MM`; education years
  remain integers.
- **Optional project details** are added individually under an **Añadir
  detalle** band and rendered as separate titled blocks with a hairline
  separator and a **Quitar** action in each header. Once an optional value
  exists, its own required fields apply; remove it to leave it out.
- **Conditional fields** state their condition: https link only for
  technologies, icon key or custom SVG only inside the Stack, and section copy
  only for Stack, Projects and Blog. Article dates are derived, not fields.
- **Image framing** detects and stores intrinsic pixel dimensions automatically
  on upload or storage selection, including SVG fallbacks; dimensions are not
  edited by hand, and a failed detection asks the editor to upload or choose
  the image again. Article covers, body images and galleries use a compact
  visual aspect-ratio picker: `Original`, `16:10`, `16:9`, `4:3`, `1:1`,
  `Otra` and a **Más** menu with `3:2`, `4:5` and `3:4`, plus an orientation
  swap icon. A compact **Cubrir / Contener** picker and an **Avanzado**
  disclosure cover the legacy CSS modes (`Rellenar`, `Sin escalar`, `Reducir
  si es grande`); **Rellenar** shows a short distortion warning. The framed
  preview is the crop tool: click or drag to place the focal point, use the
  arrow keys (Shift moves 10 %, Inicio centers), and open **Encuadre fino** for
  **Zoom** (1×–3×), horizontal/vertical range sliders and **Centrar**. Light
  and dark variants keep their own focus and zoom; low-resolution and
  proportion advisories appear as compact chips with detail on hover. Project covers
  keep the fixed `16:10` crop and logos the fixed square view. Galleries can
  reorder images, store focus/zoom per image and warn when `Original` produces
  mixed heights. Every image editor follows the same reading order —sources,
  framing, contextual notes and metadata—, names its percentage selector
  **Proporción** and its object-fit selector **Ajuste**, and formats preview
  badges as `proporción · ajuste` (with `fijo` for locked frames and an optional
  `Avatar`/`SVG` purpose suffix). Legacy documents without framing fields keep
  their previous rendering.
- **Media** is a relative R2 path with a visual preview. Projects choose one of
  three alternatives: **Portada** (light and dark images), **Logo** or
  **Monograma**. The editor validates only the selected type and keeps unsaved
  values when switching between types. The preview warns when that type is
  incomplete. Before saving, the panel HEAD-checks every referenced image and
  file against `PUBLIC_MEDIA_URL` and rejects missing objects, network/CORS
  failures and non-image responses for image paths. It requires an HTTPS R2
  origin rather than trusting a local relative URL. A failed check appears next
  to the affected field. Files can be dropped directly on a field or staged with
  **Subir archivo**; the file is validated as soon as it is selected and
  **Subir y vincular** shows real upload progress with a cancel action. The
  compact toolbar offers **Cambiar**, **Biblioteca** and an overflow menu with
  **Copiar ruta** and **Quitar imagen**; the full R2 path remains in the DOM for
  diagnostics and in the copy action. The review photo previews its circular
  1:1 crop with the same focal/zoom tool. **Biblioteca** opens the shared storage
  browser in selection mode; it starts in the field's scope folder, only lists
  the relevant root (`images/`, `files/` or `images/tech-icons/`) and never
  performs destructive operations. Its footer can hand off to the field's
  **Subir archivo** flow. Custom SVG technology icons preview as a monochrome
  mask. Optional image metadata (alt text, caption, credit and the image link,
  plus gallery captions and per-image metadata) starts hidden behind compact
  **Añadir** chips and expands into compact removable blocks, matching the
  project details pattern; required alt text is added the same way and appears
  automatically when validation needs it. The CMS blocks saving while a file is staged or
  uploading. Removing or replacing a reference leaves the old R2 object intact.
  The public preview pane renders the exact shared public component for the
  selected document directly in the panel, without an iframe. Its width comes
  from the panel (or an optional 390 px mobile container); shared views use
  container queries so nothing is clipped. It can switch the public surface
  when a document appears in more than one place (for example Proyectos/Inicio)
  and dark/light theme without changing the editor theme or the saved record.
- **Slugs** are suggested from the editorial title. The preview exposes the
  future public path before saving.
- **Relations** are chosen from loaded records, never typed as raw IDs.
- **Technologies** are ordered references with names resolved from the
  technology catalogue.
- **Lists** support add, remove and reorder without the raw JSON editor.

### Articles

The article editor separates:

1. **Contenido**: Español and English are complete versions with title, excerpt,
   category and blocks. A missing translation can be created blank or copied
   from the other language. Category suggestions come from existing articles.
   The live public URL is shown beside the fields and can be copied.
2. **Portada**: shared light and dark images, alt text and optional dimensions.
   An SVG cover warns that social cards will use the default raster image.
3. **SEO y redes**: optional localized meta title and description, with a live
   search/social preview. Empty overrides fall back to the article title and
   excerpt. Overrides feed the public page metadata and JSON-LD.
4. **Publicación**: status, featured flag, optional future schedule date and a
   slug editable only during creation. The saved URLs (ES/EN) and dates appear
   as read-only metadata with copy actions. Use the shared order dialog for
   publication position and `siteSettings` for the author signature.

The **Contenido** editor is a document-style writing surface:

- Blocks: all thirteen schema block types are editable and expanded by default;
  optional per-block collapse and **Plegar todo** remain available. A live
  stats strip shows word count, reading time and a clickable heading outline;
  block actions live in a single **Acciones del bloque** menu.
- Inline writing: Enter splits into a new paragraph, Shift+Enter inserts a line
  break, Backspace on an empty block merges backwards, and markdown shortcuts
  (`# `, `## `, `### `, `- `, `1. `, `> `, code fence) convert the current
  paragraph. A `/` on an empty paragraph opens the searchable block picker.
  Links and footnotes apply at the saved selection. Bold, italic, underline,
  strike, inline code, links and footnote references serialize back to the
  schema's `InlineNode[]`.
- Footnotes numbering is automatic. **Nueva nota** creates the reference and
  its definition at the end; advanced IDs stay under a disclosure. Heading
  anchors are suggested from the heading text so reordering does not silently
  break deep links.
- The block picker supports text search, Arrow/Home/End navigation and Escape.

Blocks can be reordered by dragging the handle in each block header or with the
arrow keys while the handle is focused. A block can also be inserted directly
after the one being edited, duplicated, or removed through its menu; removing a
block can be reverted with **Deshacer** (`Ctrl/Cmd + Z`). Stable interface keys
keep the block editor state and focus in place while the list moves. The
footnotes block stays last: the editor clamps any move that would place content
after it and protects its removal.

The editor header keeps one primary save action whose label follows the
article state (`Guardar` for drafts, `Publicar` for a first publication and
`Actualizar` for a live article). `Ctrl/Cmd + S` saves. Publishing or
unpublishing asks for confirmation when a first publication date will be fixed
or a live article will return to draft. Status changes and save results are
distinct from the build: after saving a published article, **Publicado ·
pendiente de publicación** appears with a **Publicar ahora** action.

Editing also keeps local recovery visible: autosave writes the local draft with
a timestamp, restores compare the server edition date against the draft base,
and article saves keep up to twelve local versions under **Más acciones →
Historial de versiones** (stored in this browser) for restoring into the
editor. **Duplicar registro** on an article creates a draft copy with a new slug,
without publication dates or schedule.

The first save as **Publicado** sets `publishedAt` from the schedule date when
one is provided, otherwise from the save time (UTC calendar date); saving a
draft does not set it. Once assigned, the date stays unchanged across edits,
changes back to **Borrador** and later republication. Each save refreshes
`contentUpdatedAt`. Neither date can be selected in the form or overwritten
through the CMS's advanced JSON editor. With a future schedule, the public build
excludes the article until that UTC date, and the Publisher fingerprint changes
when the date arrives so a cron run requests the build. A Firestore save precedes
the public build: this is the first editorial publication date, not the time the
static deployment goes live.

Block errors are mapped to the block and field that produced them. The summary
shows the remaining issue count; the editor also keeps the raw JSON document
available under **Más acciones → Editor JSON avanzado** for diagnostics; it is
not the primary authoring surface. The preview renders the complete public
article page (chrome, breadcrumb, meta row, cover, TOC, blocks, author card,
adjacent articles and footer) through the shared `ArticlePageView` and
`ArticleView` components. It previews a draft as it will look once published,
with the same first-publication date rules, and keeps the form and preview side
by side by collapsing the record list while it is open.

### Projects

The project editor covers the editorial title, summary, optional long
description, context, role, month-range period, visibility,
featured/collaboration flags, experience relations, ordered technology
references, media type (`cover`, `logo` or `monogram`), ordered links with only
URL and localized label, platforms, optional repositories with name and URL for
public projects, code excerpt and metadata. Reordering links controls their
public order; the first one is used for the card title. Repositories render as
their own GitHub badges in a separate group for public projects, never as
duplicated code links. Private projects hide the repositories control and, if a
draft still contains repositories after switching from public, require removing
them before saving. Date fields
open the Flowbite calendar; project, experience and certification dates keep
their month precision while the trigger shows `YYYY/MM` with slashes. The
optional project period sits in its own block, places **Inicio** and **Fin**
side by side and offers **En curso** to store `endMonth: null` while **Fin**
stays visible, disabled with **Sin fecha de fin**. **Quitar** in the period
header removes both structured fields instead of saving empty strings.

Media is required, but a logo is not. A project stores exactly one media type:

- **Portada:** light-theme image, dark-theme image, localized alt text and
  dimensions.
- **Logo:** one R2 file plus dimensions.
- **Monograma:** one or two visible letters, with no image.

The editor shows only the fields of the selected type and validates only those.
Switching type keeps the unsaved values of types already visited in this editor;
a save stores only the selected type. The preview shows a warning when the
selected type is incomplete instead of substituting a valid-looking monogram.
The public site uses the same three alternatives, so a project without a logo
can use a monogram and remains valid.

### Publication order

Articles, projects, experience, education, certifications, technologies, stack
groups and reviews share `AdminOrderDialog.vue`. Drag the handle, use the arrow
keys on it or type a position from 1 to the number of rows. The dialog shows
positions from 1; Firestore stores them from 0. Saving writes every position in
one transaction.

**Cambiar orden** is available only in the collection list. The individual
editors do not expose a numeric `order` field or a second order action. A new
record receives the next position automatically when it is saved.

- **Articles:** the published date is the primary order on the blog. The manual
  order only decides between articles that share a date. The dialog keeps each
  article inside its date group and places drafts after the published rows; the
  date rule is stated in the dialog instead of pretending a cross-date move will
  change the blog.
- **Reviews:** only approved reviews are listed and reordered. Pending reviews
  may keep an old `order` value, but they do not affect the public order.
- **Other ordered collections:** every record is listed, including private
  projects and technologies outside the stack. The content graph requires unique
  order values across the whole collection, so hidden records also participate.

While the editor has unsaved changes, the list's **Cambiar orden** button is
disabled. Save or discard changes before opening the order dialog. If the list
or a stored position changed after the dialog opened, the save is rejected and
**Recargar lista** loads the current state. Approved reviews use the same
list-only entry point; their position is shown as read-only metadata in the
review header.

### Sections, taxonomy and simple records

- **Secciones** edits only the copy each fixed chapter renders: the header, the
  About body/facts/roles, the Services lists, the five Skill areas and
  three practices, the Hero stats, the Projects “ver más” block and the
  Projects/Blog index page. **Experiencia** also edits its closing text and
  per-language CV: upload a PDF or choose one from the shared storage library
  (it opens in **Documentos**, the `files/` root). A missing file in a language
  shows the public download button disabled; hiding the CV removes it from that
  language.
  Implicit labels and actions (CV fallback label, linked project/review labels,
  stack units, Hero buttons) stay in code. Long prose uses the same
  inline/block rich-text editor as articles; structured data stays in typed
  object lists.
  The section editor never shows a field owned by another section. **Ajustes** owns the identity, contact
  channels, social links, the global article signature (name, initials and ES/EN
  biographical note), footer copy and default SEO. The author CTA is not
  editable: every article links to the localized contact section.
- **Experiencia** edits role, organisation, location, summary, achievement lists,
  month range and technologies.
- **Educación** edits years, institution, location and description.
- **Certificaciones** edits the credential title, provider, issue month and
  verification link.
- **Tecnologías** edits the type, link, Simple Icons key, optional custom SVG,
  hover colours, group relation and core flag. It explains the conditional
  requirements instead of throwing a whole-document validation error.

## Validation and saving

- The editor keeps **Guardar** only in the header. While the selected editor or
  collection loads, a rotating square indicator replaces the empty content;
  saving and uploads also show progress without adding a second save action.
- The same Zod schemas in `src/data/schemas/` validate every write.
- Required badges follow the schema. Conditional requirements, such as a logo,
  a stack icon or a section-specific copy block, are stated next to the control
  instead of being presented as universally required.
- `src/components/admin/lib/validation.ts` maps issue paths to readable Spanish
  labels and translates common Zod messages.
- The save request validates the document and the complete content graph
  through `src/lib/admin/repository.ts`. A failure never partially applies a
  graph change.
- The first failed save reveals the validation summary, field errors and
  language indicators. The editor returns from preview to focus the first
  invalid control. A successful save clears the errors and shows one toast.
- Saving writes to Firestore and updates the in-memory cache. It does not
  change the deployed HTML.
- A save or delete also checks the document inside a Firestore transaction.
  If it changed in another session after the editor loaded it, the operation
  stops and asks the editor to reload. Reordering checks the order values of
  every displayed document in the transaction. Cross-collection graph checks
  still happen before the transaction: writes to *other* documents between
  graph validation and commit are not protected by this check.

### Local recovery

Unsaved editorial drafts are stored in
`localStorage["sl-admin-draft:v1:<collection>:<id|new>"]`. A draft is written
only while the canonical normalized document differs from the saved baseline;
focusing or blurring a control, or a component emitting the same value, does
not mark the editor dirty or create a draft. Saving, explicit deletion, and
discarding the recovery offer clear the draft; stored drafts that match the
current record are removed instead of offered.

Stored drafts are checked for shape, size and matching record ID; corrupt
entries are discarded. Each draft records the server `updatedAt` it was based
on (ISO) so the restore banner can warn when another session changed the record.
The editor offers to restore a newer local draft or discard it. The generic
collection editors use this storage; reviews are edited in their own view and
are not stored locally. Contact messages and review identity data are never
stored there.

Article saves also keep up to twelve local version snapshots in
`localStorage["sl-admin-article-history:v1:<articleId>"]`, capped by entry and
total size. Deleting an article clears its history. **Borrar borradores** removes
recovery drafts only; article version history remains until the article is
deleted.

## Deletion

Delete is only available for collections that allow it. Before showing the
confirmation, `inspectDelete` runs the same graph validation used by the build
and lists any referencing document. Blocked deletes explain what to fix first.
The confirmation also states that the public site keeps the previous build
until a new deployment.

## Reseñas

The review queue separates moderation from visitor identity:

- Tabs: pending, approved or all.
- Public preview with only the selected `ReviewCard`, using the same featured
  state it has in the approved ordering. The preview uses the review's own
  locale, so it has no ES/EN switch; a pending review is shown as it will look
  once approved.
- Read-only name, email, roles, source, locale, anchor and timestamps.
  Editorial reviews may upload, select or unlink their R2 author photo.
  Visitor `photoUrl` always remains the Google profile URL.
- Editable quote and relations, validated with the review schema. A review can
  link to at most three records in total.
- Saving the quote or relations of an approved review returns it to pending.
  The editor asks for confirmation before applying that change, and Firestore
  Rules reject keeping an approved review approved while its content changes.
- Approve/return to pending. Approving asks for confirmation because the name,
  email and profile photo become public. Approving appends the review after the
  explicitly ordered reviews.
- Delete a review with confirmation. The operation is recorded in
  `adminAudit`; the public site keeps the previous build until the next
  deployment.
- **Ordenar aprobadas** opens the shared publication order dialog. Drag a row,
  use the arrow keys or type a position; saving writes the positions in one
  transaction. The dialog also normalizes legacy approved reviews without an explicit
  order.
- Broken experience or project references are marked and can be opened in their
  module.

## Mensajes

Contact messages are private and append-only in normal use:

- Search by subject, sender or email.
- All/unread filter and “mark all read” for the local read state.
- Sender, email, received date, language, owner UID and UUID document ID.
- Reply via `mailto:` and copy-email actions.
- No edit actions. The administrator may delete a message with confirmation;
  the deletion is recorded in `adminAudit` and does not touch old backups.

## Publication flow

1. Review **Requiere atención** and the publication checklist.
2. Save the editorial changes and resolve validation or relation errors.
3. Download the editorial backup before a large content change.
4. Press **Publicar ahora**, or wait up to ten minutes for the Publisher cron to
   request the build. Workers Builds runs the checks, validates Firestore and
   deploys the new static version.
5. Verify the changed public pages and the next review/contact flows.

A saved change that has not been built is still only a Firestore change. The
Publisher Worker is the trigger; the build remains the publication gate. If the
build fails, the previous Worker version keeps serving traffic.

The **Publicación** panel and the editor share one vocabulary: **Cambios
guardados sin publicar** when saved content differs from the last requested
publication, **Publicación solicitada** while the deployed site manifest still
serves a different fingerprint during the ten minutes after a request,
**Sin cambios pendientes** when the deployed manifest matches the last request,
**La última publicación no se ha aplicado** when the manifest stays outdated
past that window, and **Aún no hay una publicación de referencia** or
**No se pudo comprobar si hay cambios** when the status cannot be determined.
A failed refresh keeps the previous information but labels it as stale and
offers **Reintentar comprobación**. The panel only states that saved content is
published on the public site when `deployed.status` is `current`; otherwise it
reports the last requested publication. The same pending request notice appears
in every editorial module, not only articles, and **Publicar ahora** shows the
remaining cooldown after a recent manual or automatic request. A `429` is shown
as an informational publication-in-progress message after refreshing the status.

## Media Worker setup

`workers/media/` is an independent Cloudflare Worker project built with `cf`
and the Cloudflare Vite plugin. The static Astro site never receives an R2
credential or storage binding. Configure these values in the *build* environment
of the Worker (a local root `.env` may supply them):

| Variable | Purpose |
| --- | --- |
| `R2_BUCKET` | Existing R2 bucket serving `PUBLIC_MEDIA_URL` |
| `PUBLIC_FIREBASE_PROJECT_ID` | Fallback Firebase project whose signed ID tokens are accepted |
| `MEDIA_FIREBASE_PROJECT_ID` | Optional dedicated Firebase project for the Worker |
| `ADMIN_MEDIA_ALLOWED_ORIGINS` | Exact CMS origin(s), separated by commas. The canonical site redirects `www` to the apex; include the apex, and add `www` only if it serves the CMS directly. Include `http://localhost:4321` only when local CMS access is required. |
| `ADMIN_MEDIA_ALLOW_LOCALHOST` | `true` required to accept `http://localhost:4321`; local CMS requests can mutate production media. |
| `MEDIA_WORKER_NAME` | Worker name; defaults to `portfolio-admin-media` |
| `ADMIN_MEDIA_HOSTNAME` | Worker Custom Domain; defaults to `admin-media.northsideboy.dev` |

The deployed Worker uses the Custom Domain declared with `domains` in
`workers/media/cloudflare.config.ts` (`admin-media.northsideboy.dev` by default).
Cloudflare creates the proxied DNS record and an advanced certificate for that
exact hostname, including multi-level subdomains. This does not modify the apex,
`www` or `storage` records. `workersDev: false` is explicit, so the generated
`workers.dev` URL is not exposed.

`cf` evaluates `cloudflare.config.ts` for every command in this project,
including `cf auth login`. Export the required values (they are configuration,
not secrets) before authenticating or the config refuses to load. The config
validates that origins are bare origins, accepts localhost only when
`ADMIN_MEDIA_ALLOW_LOCALHOST=true`, and rejects duplicate origins.

Run `npm install --prefix workers/media` to install its independent toolchain.
From `workers/media/`, validate without deployment and only then deploy:

```sh
npm run check
npm run build
npm run deploy
```

`npm run deploy` uses `cf deploy --no-provision`. Review the bucket and account
before deploying. The config's R2 binding must point to the **existing** bucket;
`--no-provision` prevents accidentally provisioning a new one. Deploy only from
a reviewed release branch or tag, never from an unreviewed feature branch. The
Worker enables Workers Logs, traces and issues; monitor `media_error` entries
and the `media_request` audit records.

This repository has no staging environment. Local development may call the
production Worker when `http://localhost:4321` is allowlisted and
`ADMIN_MEDIA_ALLOW_LOCALHOST=true`. That can mutate real media, so use it
deliberately; there is no staging Worker or bucket.

Authenticate `cf` separately, then set `PUBLIC_ADMIN_MEDIA_API_URL` to the
Worker Custom Domain in the site's build environment and rebuild the static
site. Deploy the updated `firestore.rules` before allowing editorial photo
edits. The Worker validates
the Firebase signature, project, expiry and `admin: true` claim on *every*
request; the allowlisted origin is an additional browser/CORS restriction,
not the authorization boundary. R2 credentials and Firebase service-account
keys never reach the browser.

The Worker accepts PNG, JPEG, WebP and AVIF images up to 10 MB, PDF attachments
up to 10 MB, and simple sanitized SVGs for technology icons, project media and
article media (not for editorial review photos). The legacy scoped upload writes
immutable UUID paths under `/images/<scope>/` or `/files/articles/`, while the
CV scope writes PDFs at the `/files/` root. The storage
explorer can write under any `images/...` or `files/...` prefix: UUID keys are
immutable, while human-readable keys revalidate so a reused name cannot serve a
stale cached object. The CMS previews uploads before sending them, then keeps the
uploaded path in the draft until the Firestore save succeeds; an unsaved or
failed save can leave an unreferenced R2 object, which the explorer can move to
the trash later.

The storage explorer uses the same Worker with additional operations:

| Operation | Endpoint | Behaviour |
| --- | --- | --- |
| Browse | `GET /assets?prefix=...&filter=all\|image\|file\|svg` | Lists virtual folders and files with a delimiter and cursor. The legacy `?kind=` response remains compatible. |
| Upload | `POST /assets/upload?prefix=...&name=...` | Validates bytes and writes a readable key inside an existing prefix. Readable keys revalidate; UUID keys are immutable. |
| Rename | `POST /assets/rename` | Copies to a new key in the same folder, rewrites references when needed and always retains the original until deployment. |
| Replace | `POST /assets/replace?path=...` | Writes a new versioned key, rewrites references and always retains the previous object. |
| Restore | `POST /assets/restore` | Restores a `trashKey` returned by delete when the original path is free. |
| Discard | `POST /assets/discard` | Permanently deletes a `trashKey`; it does not wait for the 30-day lifecycle and cannot be undone. |
| Delete | `DELETE /assets?path=...` | Refuses any path still referenced by current editorial documents, then moves the object to `trash/`. |

**Borrado de medios:** open **Almacenamiento**, select the file and choose
**Mover a la papelera**. The Worker scans all current editorial documents
(including drafts and reviews) in Firestore via the verified administrator ID
token. If a record references the path, or Firestore cannot be fully checked,
deletion is refused. Otherwise the object is copied to `trash/<uuid>/<key>` and
the original key is removed; the bucket lifecycle deletes the trash copy after
30 days. The API returns the `trashKey`, and `POST /assets/restore` can recover
it before then. This is not an atomic transaction with Firestore: avoid
concurrent edits while deleting, renaming or replacing.

A previously deployed static version may still need an otherwise unreferenced
object. The build writes `dist/media-manifest.json` with every media path it
uses and fails when a referenced object is missing from R2, so compare the
manifest with the current Firestore graph before purging old media. Rename and
replace never delete the old key automatically; remove it only after the new
static deployment is live.

The same **Almacenamiento** page includes a **Papelera** section. It lists the
trash entries and offers **Restaurar** when the original path is still free, plus
**Descartar** for a permanent deletion. Discard removes the R2 object immediately,
does not wait for the 30-day lifecycle and cannot be undone. The section
refreshes automatically after a delete, restore or discard, when the tab regains
focus, and when it becomes visible again; the header also shows a direct
**Papelera** link with the loaded count (`+` when more pages remain in the trash).

## Analytics Worker setup

`workers/analytics/` is an independent Cloudflare Worker built with `cf` and
the Cloudflare Vite plugin. It verifies the administrator Firebase ID token and
queries Cloudflare's GraphQL Analytics API with a read-only **Account
Analytics: Read** API token. The public site Worker never receives that token.

Configure these values in the *build* environment of the Worker (a local root
`.env` may supply them):

| Variable | Purpose |
| --- | --- |
| `PUBLIC_FIREBASE_PROJECT_ID` | Fallback Firebase project whose signed ID tokens are accepted |
| `ANALYTICS_FIREBASE_PROJECT_ID` | Optional dedicated Firebase project for the Worker |
| `ALLOWED_ORIGINS` | Exact CMS origin(s), separated by commas; include `http://localhost:4321` only for local CMS development |
| `ANALYTICS_ALLOW_LOCALHOST` | `true` required to accept `http://localhost:4321`; Analytics is read-only |
| `CF_ACCOUNT_ID` | Cloudflare account ID that owns the Web Analytics site |
| `CF_SITE_TAG` | Web Analytics site tag from the Cloudflare dashboard |
| `CF_SITE_HOST` | Public hostname for edge traffic; defaults to `northsideboy.dev` |
| `ANALYTICS_WORKER_NAME` | Worker name; defaults to `portfolio-analytics` |
| `ANALYTICS_HOSTNAME` | Worker Custom Domain; defaults to `analytics.northsideboy.dev` |

Create a Cloudflare API token with only **Account → Account Analytics → Read**,
and save it as `CF_ANALYTICS_API_TOKEN` in `workers/analytics/.env.secrets`
(never in a `PUBLIC_*` variable or the site bundle). `npm run deploy` passes
that file with `--secrets-file`.

Run `npm install --prefix workers/analytics` to install its toolchain, then:

```sh
npm run check --prefix workers/analytics
npm run build --prefix workers/analytics
npm run deploy:analytics
```

The Worker serves the CMS API on its `analytics.northsideboy.dev` custom
domain; `workersDev` and Preview URLs are disabled. Set
`PUBLIC_ANALYTICS_API_URL=https://analytics.northsideboy.dev` in the site build
environment and rebuild the static site. Optional: exclude `/admin/*` from the
Cloudflare Web Analytics rule so panel visits do not enter the raw RUM dataset;
the Worker filters those paths anyway.

For local development from `http://localhost:4321`, include that origin in
`ALLOWED_ORIGINS` and set `ANALYTICS_ALLOW_LOCALHOST=true` (and
`PUBLISH_ALLOW_LOCALHOST=true` for the Publisher) before deploying the Workers.
The origin allowlist is only a CORS restriction; every request still requires an
administrator Firebase ID token. Local Publisher actions can trigger a real
production build, so use the local allowlist deliberately.

## Files

```text
src/components/admin/
├── lib/                 collection config, factories, versioned store
│                        (storeState/storeUsage slices), health, preview,
│                        validation copy, publication order, clipboard and
│                        local drafts
└── vue/
    ├── AdminApp.vue     shell, auth gate routing, unsaved guard
    ├── AdminWorkspace.vue  lazy workbench shell, navigation and dialogs
    ├── AdminNav.vue     navigation and session controls
    ├── AdminTopbar.vue  breadcrumb, command palette, theme and site link
    ├── AdminCommandPalette.vue
    ├── AdminOverview.vue
    ├── AdminCollectionView.vue
    ├── AdminReviewQueue.vue
    ├── AdminOrderDialog.vue
    ├── AdminMessages.vue
    ├── AdminMetrics.vue  Métricas module: traffic dashboard shell
    ├── AdminEditorShell.vue
    ├── AdminMasterDetail.vue  shared list/detail layout, scroll and focus
    ├── AdminPreviewPane.vue
    ├── usePointerReorder.ts, useAdminDraftHistory.ts,
    │   useAdminDraftRecovery.ts
    ├── dialogs/         extracted delete, duplicate, JSON and history dialogs
    ├── editors/         one editor per collection
    ├── fields/          shared draft controls, block picker and block editor
    ├── storage/         file explorer, storage picker, upload/listing/action
    │                    composables and dialogs/
    ├── preview/         document-only preview surface adapters, normalizers
    │                    and the canonical preview model projection
    ├── metrics/         TrafficSection.vue and TrafficChart.vue
    │                    (vue-chartjs line chart, theme-aware)
    └── ui/              panel, badge, dialog, empty state, skeleton, toast,
                         language switch
```

Admin CSS is split into ordered modules under `src/styles/admin/` imported by
`src/styles/admin.css`; admin theme tokens live with the shared tokens in
`src/assets/main/base.css` so the admin stylesheet never owns a second palette.

## Related documentation

- [Architecture: CMS and publication pipeline](architecture.md#cms-and-publication-pipeline)
- [Conventions: administrative data](conventions.md#r-auth-05--gate-administrative-data-with-the-admin-claim)
- [Media Worker README](../workers/media/README.md)
- [Publisher Worker README](../workers/publisher/README.md)
- [Analytics Worker README](../workers/analytics/README.md)
- [Design system](../DESIGN.md)
- [Tech icons guide](guides/tech-icons.md)

## Accessibility, data and release contract

- Every editor control receives its label, hint, requirement detail and error
  through `AdminField`. Errors use `aria-invalid` and `aria-describedby`, the
  first invalid control receives focus after a failed save, and the page has one
  `h1` in the topbar.
- Articles receive `contentUpdatedAt` from the save operation; the audit
  `updatedAt` is written by the transaction. Review moderation stores `updatedAt`
  in the same transaction.
- The editorial backup excludes `reviews` by default. A second explicit option
  downloads the complete backup, which contains visitor names, emails and
  profile photos. Treat that file as personal data.
- Messages are read in descending date order with a cap of 250 rows. When the
  cap is reached the inbox says so. Delete old messages you no longer need before the
  volume grows; the cap is visible, not silent. Deploy `firestore.rules` before
  relying on message or review deletion, because it grants the admin delete and
  creates the audit collection.
- The admin page sends a `Content-Security-Policy-Report-Only` header. Review
  the browser console and reports before promoting it to enforcement.
- Hashed assets under `/_astro/` and the subset font under `/fonts/` are cached
  as immutable. The admin HTML continues to revalidate.
- The dashboard owns the real Publisher status and last build time. Saving an
  editor writes Firestore only; the publication panel explains that saving does
  not publish and when the Publisher Worker will request a build.
- Editorial reviews are created through the Admin SDK or the Firebase Console;
  the panel moderates them and can edit their editorial photo, but it does not
  create the document. Visitor reviews keep their Google identity.

## Backup and recovery

- **Copia editorial sin datos personales** exports the managed collections
  except reviews. Use it for routine content changes.
- **Copia completa con datos personales** includes reviews and their identity
  fields. The UI asks for confirmation; store it privately and delete it when it
  is no longer needed.
- Enable Firestore point-in-time recovery (PITR) and a scheduled export in
  Google Cloud. The repository cannot enable either. Record the retention
  window and run one restore drill against a throwaway project before relying
  on it.
- A deleted message or review leaves an `adminAudit` entry, but old exports and
  PITR snapshots may still contain the data until they expire.

## Known limits

- R2 uploads, storage browsing and explicit deletion require the independently
  deployed Worker and `PUBLIC_ADMIN_MEDIA_API_URL`; without them, existing paths
  can still be previewed but upload, rename, replace and delete actions return a
  configuration error. The public R2 origin must allow `HEAD` from the CMS site
  for save validation.
- **Publicar ahora** requires the deployed Publisher Worker and
  `PUBLIC_PUBLISHER_API_URL`. If the API is unavailable, the button reports a
  configuration error; the content cron still requests a build after the next
  successful detection, or an operator can deploy `dist/` manually.
- **Métricas** requires the deployed Analytics Worker and
  `PUBLIC_ANALYTICS_API_URL`; without them the module explains that it is not
  configured. Web Analytics excludes visitors in the EU when the Cloudflare
  `lite` rule is enabled, and adblockers can suppress the beacon; the edge
  section gives a beacon-independent request count. Cloudflare aggregates and
  samples older data, so figures are directional rather than billing-grade.
- Reference rewrites patch current Firestore documents one by one. Renaming or
  replacing an object used by many records can take a moment and is not atomic;
  both R2 objects remain until the rewrite finishes. Public HTML from a previous
  build and references outside the managed collections are not scanned.
- Preview is an in-app rendering of the shared public Vue view for the selected
  document only, directly inside the panel and without an iframe, not a
  deployment. It can show draft content that the public build will reject until
  the document is valid; validation diagnostics stay in the admin chrome outside
  the preview surface. The preview never invokes auth, form submission or
  external navigation.
- The administrative interface is Spanish-only; the public preview switches
  between Español and English.
- Message read state is local to one browser and is not stored in Firestore.
- The panel does not subscribe to Firestore. A reorder saved in another tab is
  detected when you save the dialog; **Recargar lista** loads the current order.
- Reviews are still loaded as a whole because the order dialog and the content
  graph need the approved set. Add cursor pagination if the collection grows
  beyond a few hundred rows.
- Firestore PITR and scheduled exports are infrastructure settings, not code.
  Enable them in Google Cloud and document the restore drill before relying on
  the manual backup button alone.
- Firestore Rules enforce access and a few invariants, not the complete Zod
  schema. The build remains the publication gate; a malformed admin write keeps
  the previous deployment live.
- The CSP is report-only until a real sign-in, upload and publish pass through
  the browser without violations. Promote it deliberately after that evidence.
