# Section copy and site settings

The portfolio has thirteen fixed chapters. Their copy lives in Firestore and is
validated at build time. The sidebar entry **Página → Inicio** edits them;
**Página → Ajustes** edits the singleton identity/contact document.

## What each section owns

| Section id | Public surfaces | Managed fields |
| --- | --- | --- |
| `hero` | Home `#top`, stats strip | eyebrow, statement, action labels, up to two stats and the highlighted stat |
| `about` | Home `#about` | eyebrow, one plain-text title, body, optional facts and roles, group headings and action labels |
| `services` | Home `#services` | header, group headings, CTA, 1–6 primary and up to 8 complementary services (title, description, scope) |
| `skills` | Home `#skills` | header, group headings, 2–5 areas, initial area, up to 4 practices with icons and a project link label |
| `stack` | Home `#stack` | header |
| `ai` | Home `#ai` | header, method heading, 1–8 method blocks (title, description, linked technologies/concepts), integrations heading and introduction, 1–8 capabilities (title, description) and contact action |
| `experience` | Home `#experience` | header, closing text, CV file and download label |
| `projects` | Home `#projects`, `/proyectos/` | header, catalog link label, `more`, `index` |
| `education` | Home `#education` | header and closing text |
| `certifications` | Home `#certifications` | header and closing text |
| `blog` | Home `#blog`, `/blog/`, articles | header, archive link label, `index` |
| `reviews` | Home `#testimonials` | header, invitation title, body and action label |
| `contact` | Home `#contact` | header, free-form subtitle (`question`), paragraph, badges, form title and supporting text |

`header` means `eyebrow`, `title` and `lead`. `more` has `eyebrow`, `title` and
`lead`. `index` has `eyebrow`, `title`, `lead` and `meta.title` /
`meta.description`.

Each language owns its lists. Adding, duplicating, moving or deleting rows in
one language leaves the other unchanged. The first primary service is featured.
The highlighted stat, initial skill area and practice icons also belong to the
active language. **Ver referencia** shows the other language for comparison.

Visibility is stored per language. `publicSections()` filters hidden content
for the public site and preview while the editor retains the original values.
Each language links its own CV PDF from **Documentos** (`files/`); without a
file, the public download button is rendered disabled.
The read adapter in `src/data/schemas/legacy.ts` joins older two-part About
titles and removes obsolete formatting and list identifiers before validation.

## Text types

- **Plain text** is used for titles, eyebrows, labels, buttons, facts, stats,
  tags and SEO metadata. It must not contain markup.
- **Rich inline text** is used for a single prose paragraph: section leads,
  hero statement, service descriptions, AI method and capability descriptions,
  skill `what`, role descriptions, contact paragraph and the Projects/Blog
  `lead`. It supports bold, italic, underline, strike, code and links.
- **Prose blocks** are used for the About body. The block editor supports
  paragraph, list, quote, callout and divider. Headings and media are
  intentionally excluded.
- **Object lists** keep the structured content typed: facts, roles, services,
  AI method blocks and capabilities, skills areas/practices and stats.
  AI method blocks link technologies and concepts through the same
  `tech[].id` references used by projects and experience.

The editor is generated from the field manifest. There is no per-section Vue
editor component and no textarea-per-paragraph pattern.

## What stays in code

The following remain in code on purpose:

- default action labels, Stack unit labels and singular/plural relation labels;
- `areasKeys` in Habilidades, an accessibility instruction for the tab list;
- colors and the available practice icons;
- navigation labels, form labels, validation messages and ARIA copy;
- project filters, card actions, article navigation and review UI.

Experience, projects, education, certifications, articles and reviews have
their own modules for editing individual entries.

`src/data/content.ts` provides the interface text and fallback labels. The
section document stores editorial content and custom labels.

## What lives in Ajustes

The `siteSettings` singleton owns:

- identity: professional name, alias, localized visible role, SEO job title and
  availability;
- contact: email, phone, WhatsApp number and social links;
- location: localized label, short label, locality, country and timezone;
- article author: name, initials and ES/EN biographical note;
- footer: tagline, edition and copyright;
- default SEO: title, description and social image alt per locale.

The header, footer, hero, About plate, contact section, article byline, JSON-LD
and default metadata read the same document.

## Adding or changing a managed field

1. Add the field to the relevant schema in `src/data/schemas/siteSection.ts` or
   `siteSettings.ts`.
2. Add it to the editor manifest in `src/data/sections/definitions.ts`.
3. Render it in the public component or Astro page. A field with no consumer is
   a defect (R-DATA-13).
4. Add it to `src/data/sectionSeeds.ts` so a new environment can be initialised.
5. Update the migration transformer in `src/data/sectionMigration.ts` when a
   legacy shape exists.
6. Run `npm run check`, `npm test` and `npm run test:browser`.

## Seeding and rollback

The public build never imports the seed copy. It is used only by the migration
command:

```sh
npm run seed                        # dry-run
SEED_WRITE=1 npm run seed           # backup in .backups/, then write
SEED_ROLLBACK=.backups/site-content-....json npm run seed
```

Pause the Publisher cron before migrating a live environment: the previous
deployed schema does not accept the new documents. After the seed, run the real
build, publish and re-enable the cron.

The build service account is read-only. The seed tries the Admin SDK first; if
Firestore returns `permission-denied`, it falls back to the developer's Firebase
CLI OAuth session (run `firebase login` first). The fallback uses Firestore IAM,
not Security Rules. Alternatively, grant the service account
`roles/datastore.user` and keep the Admin SDK path.
