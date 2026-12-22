# Sign-in options and app scheme on the API

Recorded 2026-12-22 by the software factory, job `266a6d4a-2092-44d2-9334-74192ba95d32`.

## Context

GET /sign-in/options must say what the phone can offer.

## Decision

signInOptions(env, hasMailer) in apps/api/src/features/sign-in/sign-in.logic.ts: all false unless AUTH_ENABLED is exactly 'true'; email needs a mailer (RESEND_API_KEY or AppOptions.mailer); apple and google need both their client id and secret. APP_SCHEME (default 'sidequest-v2', from defaultAppScheme in auth.ts) is trusted by Better Auth as '<scheme>://' and '<scheme>://*' and used by /sign-in/open. The expo() server plugin from @better-auth/expo (same version as better-auth) is on.

## Consequences

Route tests pass createFakeMailer() as createApp(env, { mailer }). The sign-in email's link uses the origin of the request that asked for it, so staging mails staging links.
