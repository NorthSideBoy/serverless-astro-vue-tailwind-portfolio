# Seed content and run migrations

How to seed fixed site content, back it up and execute the historical data
migrations safely. Schema details live in [../data-model.md](../data-model.md).

## Seed fixed site content

A new environment needs the section documents and the `siteSettings`
singleton. The seed is idempotent, validates every document and preserves
existing copy:

```sh
npm run seed                # dry-run: shows creates and changed keys
SEED_WRITE=1 npm run seed   # writes and saves a backup in .backups/
SEED_ROLLBACK=.backups/site-content-....json npm run seed
```

The last form restores a backup. Pause the Publisher cron while migrating a live
environment, because the previous build schema does not accept the new
documents. The build service account is read-only: the seed tries the Admin SDK
and, on `permission-denied`, falls back to the Firebase CLI OAuth session
(`firebase login`). Granting the service account `roles/datastore.user` keeps
the Admin SDK path available.

## Editorial backups

Before large editorial changes:

1. Open `/admin/` → **Resumen** and download an editorial backup.
2. Restore affected documents from the backup or a Firestore backup if needed.
3. Press **Publicar ahora** or wait for the Publisher cron to request the build.

Firestore PITR and scheduled exports are infrastructure settings in Google
Cloud, not repository code. Enable them and document the restore drill before
relying only on the manual backup button.

## Remove redundant slugs from v2 data

To remove redundant slugs from existing v2 data, pause the CMS and Publisher,
then run:

```sh
node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --dry-run
node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --apply
node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --verify
# If needed: --rollback .backups/redundant-slugs-<timestamp>.json
```

`--apply` saves a restricted-permission backup before the first write and uses
update-time preconditions. The build and CMS temporarily normalize legacy
documents **on read**; new saves persist only the current fields. Publish that
compatible build first, then pause editorial writes while applying and verifying
the one-time migration. The old deployed build still expects slugs and must not
run against migrated data. Never deploy `CONTENT_SOURCE=fixture` output.

A dry-run does not write any documents. Project and experience fragment links
change to UUID-based anchors; old fragments intentionally stop working. Articles
keep their routes unchanged.

## Historical v1 → v2 UUID schema migration

`scripts/migrate-uuid-schema.mjs` is the historical v1 → v2 migration and is
not for current databases. Its commands remain for reference:

```sh
node scripts/migrate-uuid-schema.mjs --export
node scripts/migrate-uuid-schema.mjs --dry-run
node scripts/migrate-uuid-schema.mjs --apply
node scripts/migrate-uuid-schema.mjs --verify
node scripts/migrate-uuid-schema.mjs --rollback .backups/schema-v1-<timestamp>.json
```

The script exports every collection to `.backups/`, writes the transformed plan
to `.backups/schema-v2-plan-*.json`, validates UUIDs and unique slugs, and
records the old → new mapping in `migrations/{uuid}`. Run the plan through:

```sh
MIGRATION_PLAN=... npm test -- tests/migration-plan.test.ts
```

before applying. The public HTML keeps serving the previous build while the
Publisher and CMS are paused for the migration window.
