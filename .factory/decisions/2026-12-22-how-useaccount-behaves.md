# How useAccount() behaves

Recorded 2026-12-22 by the software factory, job `cd240a31-277f-484d-938b-3f50942e91b4`.

## Context

Part 1 of 'Sign in with an emailed link on the phone' built apps/mobile/src/auth/auth.ts and apps/mobile/src/store/account.tsx.

## Decision

sendLink, signInWithCode and signOut resolve to null when they worked, else an AuthError: 'no_network', 'wrong_code', 'too_many_tries' or 'failed'. useAccount() also gives checked, false until the server has answered or could not be reached. The last options and address are kept in AsyncStorage under sidequest.account.v1 (KeptAccount in packages/shared) and show at once at start, before the server answers. A sign-in or sign-out made during that first check wins over its answer. signOut always signs the phone out, even when it returns an error.

## Consequences

Screens pick their message by AuthError and do not catch exceptions. With nothing kept, status is 'off' until checked is true. The server is asked only once per app start, so a first start with no network stays 'off' until the next start.
