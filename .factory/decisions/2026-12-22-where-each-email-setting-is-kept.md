# Where each email setting is kept

Recorded 2026-12-22 by the software factory, job `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

MAIL_FROM, WEB_URL and WEEKLY_EMAIL_DAILY_CAP all affect emails from the staging API, and a deploy treats secrets and plain values differently.

## Decision

MAIL_FROM is a repository secret that setup-staging.yml copies to the staging API Worker as a Worker secret. WEB_URL and WEEKLY_EMAIL_DAILY_CAP are plain values under vars in apps/api/wrangler.jsonc, and the weekly send now reads both. The cap is 80 when it is missing or not a whole number; 0 sends nothing. This is in the README under Workers Logs, because the section 'Emails and the weekly picks' was not yet on the branch the send was built on.

## Consequences

Once both changes are merged, remove the sentence in 'Emails and the weekly picks' that says nothing reads these settings yet, and give the default of 80 there. setup-production.yml does not pass on MAIL_FROM or the provider keys.
