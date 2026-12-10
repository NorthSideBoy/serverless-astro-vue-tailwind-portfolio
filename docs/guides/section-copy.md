# Section copy and site settings

The portfolio has twelve fixed chapters. Their copy lives in Firestore and is
validated at build time. The sidebar entry **Sitio → Secciones** edits them;
**Sitio → Ajustes** edits the singleton identity/contact document.

## What each section owns

| Section id | Public surfaces | Managed fields |
| --- | --- | --- |
| `hero` | Home `#top`, stats strip | eyebrow, statement, two stats |
| `about` | Home `#about` | eyebrow, title, titleAccent, body, facts, roles |
| `services` | Home `#services` | header, editorial labels, CTA, primary and complementary services (title, description, scope) |
| `skills` | Home `#skills` | header, five areas (label, detail, decision, what) and three practices (label, what) |
| `stack` | Home `#stack` | header |
| `experience` | Home `#experience` | header |
| `projects` | Home `#projects`, `/proyectos/` | header, `more`, `index` |
| `education` | Home `#education` | header |
| `certifications` | Home `#certifications` | header |
| `blog` | Home `#blog`, `/blog/`, articles | header, `index` |
| `reviews` | Home `#testimonials` | header |
| `contact` | Home `#contact` | header, question, paragraph, badges |

`header` means `eyebrow`, `title` and `lead`. `more` has `eyebrow`, `title` and
`lead`. `index` has `eyebrow`, `title`, `lead` and `meta.title` /
`meta.description`.

## Text types

- **Plain text** is used for titles, eyebrows, labels, buttons, facts, stats,
  tags and SEO metadata. It must not contain markup.
- **Rich inline text** is used for a single prose paragraph: section leads,
  hero statement, service descriptions, skill `what`, role descriptions,
  contact paragraph and the Projects/Blog `lead`. It supports bold, italic,
  underline, strike, code and links.
- **Prose blocks** are used for the About body. The block editor supports
  paragraph, list, quote, callout and divider. Headings and media are
  intentionally excluded.
- **Object lists** keep the structured content typed: facts, roles, services,
  skills areas/practices and stats.

The editor is generated from the field manifest. There is no per-section Vue
editor component and no textarea-per-paragraph pattern.

## What stays in code

The following remain in code on purpose:

- implicit section labels and actions: Hero buttons, the About record/roles
  headings, the Skills headings and close action, the Stack unit labels, and the
  Experience CV button plus singular/plural relation labels;
- `areasKeys` in Habilidades, an accessibility instruction for the tab list;
- the selected area, colors and practice icons;
- navigation labels, form labels, validation messages and ARIA copy;
- project filters, card actions, article navigation and review UI;
- identity, contact, author, footer and SEO defaults (these live in Ajustes);
- entries of Experiencia, Proyectos, Educación, Certificaciones, Blog and
  Reseñas (these live in their own modules).

The rule is simple: if the UI structure already implies the text (a button, a
singular/plural relation label, a unit label or a selected-state label), it
belongs in `src/data/content.ts`. Editorial headings and CTA copy that someone
could rewrite stay in the section document. Services keeps its three labels for
that reason.

`src/data/content.ts` keeps only that UI, validation, navigation and
accessibility copy. The full editorial body of a fixed section belongs to its
Firestore document.

## What lives in Ajustes

The `siteSettings` singleton (`slug: 'main'`) owns:

- identity: professional name, alias, visible role, SEO job title, availability;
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
npm run seed:content                        # dry-run
SEED_WRITE=1 npm run seed:content           # backup in .backups/, then write
SEED_ROLLBACK=.backups/site-content-....json npm run seed:content
```

Pause the Publisher cron before migrating a live environment: the previous
deployed schema does not accept the new documents. After the seed, run the real
build, publish and re-enable the cron.

The build service account is read-only. The seed tries the Admin SDK first; if
Firestore returns `permission-denied`, it falls back to the developer's Firebase
CLI OAuth session (run `firebase login` first). The fallback uses Firestore IAM,
not Security Rules. Alternatively, grant the service account
`roles/datastore.user` and keep the Admin SDK path.
