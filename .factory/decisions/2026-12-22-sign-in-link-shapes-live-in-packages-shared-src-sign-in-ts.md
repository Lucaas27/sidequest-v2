# Sign-in link shapes live in packages/shared/src/sign-in.ts

Recorded 2026-12-22 by the software factory, job `266a6d4a-2092-44d2-9334-74192ba95d32`.

## Context

The API builds the emailed link and the app address; the phone will read the same app address.

## Decision

SignInOptions {enabled, email, apple, google} and SignInLink {email, code: 6 digits} are zod schemas there. signInPageUrl(origin, link) gives <origin>/sign-in/open?email=&code= and appSignInUrl(scheme, link) gives <scheme>://sign-in?email=&code=. The phone should parse the deep link with SignInLink.

## Consequences

Change the link format in one place only. The open page answers 400 with no app link when SignInLink rejects the query.
