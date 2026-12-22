# Where each email setting is kept

Recorded 2026-12-22 by the software factory, job `c3992567-0b18-4806-80e8-caf3f295885f`.

## Context

MAIL_FROM, WEB_URL and WEEKLY_EMAIL_DAILY_CAP all affect emails from the staging API, and a deploy treats secrets and plain values differently.

## Decision

MAIL_FROM is a repository secret that setup-staging.yml copies to the staging API Worker as a Worker secret. WEB_URL and WEEKLY_EMAIL_DAILY_CAP are plain values under vars in apps/api/wrangler.jsonc. The README section 'Emails and the weekly picks' explains all three.

## Consequences

The job that adds the Thursday send should read these exact names, add them to apps/api/src/env.d.ts, write the cap's default in that README section and remove its sentence saying nothing reads them yet. setup-production.yml does not pass on MAIL_FROM or the provider keys.
