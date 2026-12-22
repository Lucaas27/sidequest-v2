# No limit on sign-in requests on the API

Recorded 2026-12-22 by the software factory, job `a3528ca7-f27d-4a5e-80ad-70816d4e4262`.

## Context

Better Auth limits requests by itself only when NODE_ENV is 'production', which a Worker does not set, and it falls back to a public default secret when BETTER_AUTH_SECRET is missing. Its limit keeps one count per address and route, so 5 codes every 10 minutes could still use up Resend's 100 emails a day from one place.

## Decision

Sign-in is limited; the title is kept from the first decision. createAuth always sets rateLimit on, counted in the D1 table rateLimit (migration 0006) by cf-connecting-ip and route: 5 emailed codes, and 10 tries at a code, then a 10 minute wait after the last answered request. One address also gets at most 15 emailed codes per UTC day (dailyEmails in auth.ts), counted in emailed_code_days (migration 0007) by the before hook, with the address from Better Auth's getIP. Other sign-in routes keep Better Auth's own limits. createAuth and signInOptions both treat sign-in as off when the secret is missing.

## Consequences

The phone's message says 10 minutes, so change it with signInLimits. Over the daily limit the answer is 429 with the code tooManyEmailsToday from packages/shared, which the phone shows as 'try again tomorrow'. Keep dailyEmails under 100 minus WEEKLY_EMAIL_DAILY_CAP. The reviewer's fixed code sends no email and is not counted. A new route that emails a code must count too. wrangler dev needs BETTER_AUTH_SECRET, passed with --env-file, or sign-in is off.
