# Signed-in sessions in API route tests

Recorded 2026-12-22 by the software factory, job `292e5b92-e46f-4f31-99a7-b20bfb558704`.

## Context

Route tests must use a real session, not a stand-in.

## Decision

See signedIn(email) in apps/api/src/features/account/account.route.test.ts: createApp({...env, AUTH_ENABLED: 'true', BETTER_AUTH_SECRET}, {mailer: createFakeMailer()}), POST /api/auth/email-otp/send-verification-otp, read the 6-digit code from mailer.sent, POST /api/auth/sign-in/email-otp, and send res.headers.getSetCookie() back as the cookie header. Use a different email per test.

## Consequences

To try a signed-in address on a local wrangler dev without a mail service, ask for a code and read it from the local verification table (value is '<code>:<tries>') with wrangler d1 execute --local; the log then shows one expected 'mailer_not_configured' error.
