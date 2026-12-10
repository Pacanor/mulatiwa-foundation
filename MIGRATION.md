# Migration from old Mac (10 Dec 2026)

Branch `migration/old-mac-2026-12`, based on `main` @ the commit before this one.
This captures work that existed **only on the old machine** (uncommitted on `main`).

## Carried over
**Modified**
- `server/index.js` (+~110 lines): new staff invite routes `GET /internal/giving/invite`,
  `GET /internal/giving/invite/preview`, `POST /internal/giving/invite/send` (token-protected)
- `server/mail.js`: `sendWithResend` accepts an optional `replyTo`
- `server/report-page.js`: donations log page now shows staff tabs (Log / Invite)

**New**
- `server/invite-mail.js`: builds and sends invite emails via Resend (uses `PUBLIC_SITE_URL`)
- `server/invite-page.js`: staff page for sending invites (subject, contact list, donate link)
- `server/staff-chrome.js`: shared HTML helpers/layout for staff pages

## Not carried over
- `scripts/sample-invite-contacts.csv`: holds real names/emails and this repo is **public**.
  Recreate locally with header `name,email` if you need it for testing; do not commit it.

## Picking it up
```
git fetch origin && git switch migration/old-mac-2026-12
```
Review, then merge into `main` (or open a PR) when ready.
