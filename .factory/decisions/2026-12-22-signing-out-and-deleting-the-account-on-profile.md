# Signing out and deleting the account on Profile

Recorded 2026-12-22 by the software factory, job `cd6ad1aa-c96a-4f5e-b245-5f489ccbda1f`.

## Context

The signed-in Profile job added Sign out and Delete my account.

## Decision

useAccount().deleteAccount() resolves to null or an AuthError like signOut. auth.ts sends DELETE /account with the cookie from Better Auth's client.getCookie() and credentials 'omit', and forgets the session only after a 200. Both keep the phone's saved things and choices. useSignedIn in use-profile.ts holds the DeleteStep ('ask' | 'deleting' | AuthError); a delete that fails after the sheet was closed opens the sheet again.

## Consequences

Any other signed-in call outside /api/auth (such as /account/state) should send the session the same way from auth.ts. A 401 counts as 'failed', and the sheet tells the person to sign out and in again. When saved things are copied to the account, check the sheet's words still hold.
