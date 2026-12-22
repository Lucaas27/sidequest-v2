# Writing the weekly email

Recorded 2026-12-22 by the software factory, job `7ffd7a3d-496a-4786-b784-c9ff51e055b8`.

## Context

The job that sends on Thursdays needs one email per person, the same on a second try.

## Decision

weeklyEmail({town, picks, webOrigin, apiOrigin, token, now}) in apps/api/src/features/weekly-email/email.logic.ts returns subject, text, html and headers; add `to` and hand it to the mailer. It accepts webOrigin null and then throws, so pass the result of webOrigin(apiOrigin, env.WEB_URL) straight in. It reads no clock and uses no chance.

## Consequences

Build every email in a batch before setting sentWeek or calling sendMany. It does not refuse an empty list of picks: the caller must skip a town with none. Pass the picks' madeAt as now.
