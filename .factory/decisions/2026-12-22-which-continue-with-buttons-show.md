# Which Continue with buttons show

Recorded 2026-12-22 by the software factory, job `cba40a92-5c28-4a83-b64d-9d5c489d552b`.

## Context

The server's options and what the phone can do both matter.

## Decision

useAccount().providers lists them in order (Apple first), from offeredProviders in account.logic.ts. The sheet reads that and not options.apple or options.google. When email is off but a provider is on, the sheet's kind is 'providers' with a Not now button. SignInForm.way says what was tried last, so a problem shows by the buttons or under the email field.

## Consequences

Use providers for any new sign-in button. Developer states: ?signIn=providers, provider-failed and providers-only.
