# Deleting an account is DELETE /account, not Better Auth's delete-user

Recorded 2026-12-22 by the software factory, job `efdfe5b8-b76c-4f57-8406-cd3fae53f46e`.

## Context

Job 4 of 'Free accounts, the daily limit and reminders' let a signed-in person delete their account.

## Decision

accountRoute in apps/api/src/features/account/account.route.ts answers DELETE /account by deleting the user row and replying 200 {deleted: true} with no-store. Sessions, accounts and account_state go through ON DELETE CASCADE. Better Auth's own delete-user stays off, because it wants a fresh session or an extra email step. The '/account/*' check also covers '/account' itself (401 sign_in_needed without a session).

## Consequences

The reply does not clear the cookie; the phone should forget its session itself after a 200. A new table holding someone's data must reference user(id) ON DELETE CASCADE so deletion removes it. Emailed codes in the verification table are not removed, they expire on their own. In route tests, signedIn(email) now also returns call(method, path, body) and cookie.
