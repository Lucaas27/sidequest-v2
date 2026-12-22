# Where each email setting is kept

Recorded 2026-12-22 by the software factory, jobs `c3992567-0b18-4806-80e8-caf3f295885f` and `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

MAIL_FROM, WEB_URL and WEEKLY_EMAIL_DAILY_CAP all affect emails from the staging API, and a deploy treats secrets and plain values differently.

## Decision

MAIL_FROM is a repository secret that setup-staging.yml copies to the staging API Worker as a Worker secret. WEB_URL and WEEKLY_EMAIL_DAILY_CAP are plain values under vars in apps/api/wrangler.jsonc, and the weekly send reads both. The cap is 80 when it is missing or not a whole number; 0 sends nothing. The README section 'Emails and the weekly picks' explains all three settings, and Workers Logs describes the send itself.

## Consequences

Keep these exact names in apps/api/src/env.d.ts and the README. If the cap's default changes, change it in both README sections. setup-production.yml does not pass on MAIL_FROM or the provider keys.
