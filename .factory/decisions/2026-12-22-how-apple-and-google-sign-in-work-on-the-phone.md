# How Apple and Google sign-in work on the phone

Recorded 2026-12-22 by the software factory, job `cba40a92-5c28-4a83-b64d-9d5c489d552b`.

## Context

Job 6 of 'Free accounts, the daily limit and reminders' added both to apps/mobile/src/auth/auth.ts.

## Decision

signInWithApple() uses expo-apple-authentication and asks for the email only. signInWithGoogle() uses AuthRequest and exchangeCodeAsync from expo-auth-session with PKCE. Both send the idToken to Better Auth's signIn.social. AuthError has a new value, 'cancelled', for a closed window: screens show nothing for it. Google's way back is the client id reversed plus ':/oauthredirect'; iOS needs no scheme in app.config.ts for it.

## Consequences

Both are iPhone only. Android needs its own Google client id, a scheme in the app and a second audience on the server. canUse(provider) in auth.ts is where that is decided.
