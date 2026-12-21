# Operate Firestore security rules

How to review, test and deploy `firestore.rules`, and which operational security
controls complement them. For the data contract see
[../data-model.md](../data-model.md); for normative rules see
[../conventions.md](../conventions.md) sections 9–10.

## The security boundary

[`firestore.rules`](../../firestore.rules) is the write boundary. The Admin SDK
bypasses rules during the build; every browser operation is checked.

| Collection | Browser permission |
| --- | --- |
| `reviews/{reviewId}` | `get` for the owner (`resource.data.authorUid == request.auth.uid`) or the admin |
| `reviews` | `list` only with an owner `authorUid` filter; admin list allowed |
| `reviews/{reviewId}` | `create` for a verified Google user with UUID `id`, separate `authorUid`, `approved == false` and validated fields |
| `reviews/{reviewId}` | `update` only while the stored review is still unapproved and owned by the caller |
| `reviews/{reviewId}` | `delete` admin only with atomic `adminAudit/{reviewId}` |
| `forms/{messageId}` | `create` only for a verified Google account whose UID and email match the document; ID is a UUID |
| `forms/{messageId}` | `get`, `list`, `update` denied; `delete` admin only with atomic `adminAudit/{messageId}` |
| Editorial collections | Admin claim only |
| Everything else | Denied |

Additional guarantees in the rules:

- Review author provider must be Google; photo URLs must be HTTPS ending in
  `.googleusercontent.com`.
- Review create/update timestamps must be recent, limiting replay.
- Clients write identity fields once; `createdAt` and `order` are immutable and
  clients can never write `approved: true`.
- Contact messages require a recent server timestamp and are append-only.
- Every create/update checks `data.id == documentId`, `isUuid(documentId)` and
  `schemaVersion == 2`.

## Change and deploy rules

There is no staging project. Treat every rules edit as a production change.

1. Edit `firestore.rules` and, when limits or fields change, update the matching
   Zod schemas and `REVIEW_LIMITS` / `CONTACT_LIMITS` in the same change.
2. Update or add tests (`tests/rules.test.ts`, `tests/contact.test.ts`,
   `tests/reviews.test.ts`).
3. Run the local checks:

   ```sh
   npm test
   ```

4. Validate and deploy the rules to the default project in
   [`firebase.json`](../../firebase.json) (`firestore.rules`, default database):

   ```sh
   npx firebase-tools deploy --only firestore:rules
   ```

5. Confirm the deployed rules and exercise the key flows (owner read/write,
   unapproved review edit, denied public list, denied `forms` read). If the
   Firebase MCP server is connected, `firebase_validate_security_rules` and
   `firebase_deploy` with `only: "firestore"` perform the same checks and deploy.

## Roll back rules

Rules are versioned in Git and by Firebase. To roll back:

1. Restore the previous `firestore.rules` from the last known good commit.
2. Re-run `npm test` and deploy with
   `npx firebase-tools deploy --only firestore:rules`.
3. Verify the browser flows that depend on the changed rules.

Rolling back rules does not change stored documents or the deployed static HTML.

## Administrative access and backups

- The `admin` claim is assigned server-side (Firebase Auth custom claims), never
  from the browser. Only accounts with `admin: true` can read editorial
  collections, moderate reviews, read/delete `forms`, read/write `adminAudit`
  and use the media or publisher Workers.
- The Admin SDK and Firebase Console remain operational fallbacks when the CMS
  or a Worker is unavailable.
- Enable Firestore PITR and scheduled exports in Google Cloud and document the
  restore drill; they are infrastructure settings, not repository code.

## Operational hardening

The rules constrain payload shape, not request rate. Before exposing the forms
to significant traffic:

- Enable **Firebase App Check** for the web app and enforce it for Firestore and
  Identity Toolkit after testing.
- Configure usage and budget alerts in Google Cloud.
- Add a hosting-level WAF or bot rule if available.
- Consider a backend or App Check enforcement if abuse appears.

For Google popup sign-in:

- Add `localhost` and the production domain to **Firebase Authentication →
  Settings → Authorized domains**.
- If the host sends `Cross-Origin-Opener-Policy`, use
  `same-origin-allow-popups`.
- A Content Security Policy must allow `identitytoolkit.googleapis.com`,
  `securetoken.googleapis.com`, `firestore.googleapis.com`,
  `<project-id>.firebaseapp.com`, `accounts.google.com`,
  `*.googleusercontent.com`, and `https://api.emailjs.com` in `connect-src` if
  EmailJS is enabled.

## Secrets and privacy checklist

- Never commit `.env`, `workers/publisher/.env.secrets` or a service-account
  JSON file.
- Never place the EmailJS private key in a `PUBLIC_*` variable.
- Never import server-only modules such as Firebase Admin from client code.
- Never ship R2/S3 credentials to the browser; the media Worker uses an R2
  binding.
- Never render visitor content with `v-html` or `set:html`.
- Never store raw SVG markup in Firestore.
- Never log contact messages, review text or EmailJS payloads.

The approved review email is intentionally published as a `mailto:` link. It is
PII and scrapeable; do not add other private fields to the public review model.

## Firebase project setup

1. Create a Firebase project and enable Cloud Firestore.
2. Enable the Google sign-in provider:
   ```sh
   npx firebase-tools deploy --only auth
   ```
   The provider configuration lives in [`firebase.json`](../../firebase.json).
3. Add authorized domains for `localhost`, `northsideboy.dev` and
   `www.northsideboy.dev`.
4. Publish the Google OAuth consent screen before opening the flow to external
   visitors.
5. Deploy the security rules as described above.
6. Seed the editorial collections (see
   [seed-and-migrations.md](seed-and-migrations.md)). `reviews` may stay empty.
7. Create the shared read-only service account `portfolio-content-reader` with
   `roles/datastore.viewer` for Workers Builds and the Publisher Worker.
