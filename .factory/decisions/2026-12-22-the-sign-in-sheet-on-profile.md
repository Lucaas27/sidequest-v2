# The sign-in sheet on Profile

Recorded 2026-12-22 by the software factory, job `f9dd6b8d-5a81-4d9c-8582-1654e06eeaa7`.

## Context

Part 2 of 'Sign in with an emailed link on the phone' built the sheet for typing an email and code.

## Decision

One Sheet (now exported from @app/ui/native, with a new TextField) shows every step in place. signInSheet(account, form) in apps/mobile/src/features/profile/profile.logic.ts gives its words for kind 'soon' | 'email' | 'code' | 'signed-in'; useSignIn in use-profile.ts holds the typed text and calls. 'Accounts are coming soon' shows when status is 'off' or options.email is false. Once signed in, the sheet says 'You’re signed in'.

## Consequences

The Profile panel itself still says 'Sign in or join free' when signed in; the signed-in Profile is a later job. If another feature needs the sheet, move it out of features/profile first. The words speak only of a code; mention the link once app/sign-in.tsx handles it.
