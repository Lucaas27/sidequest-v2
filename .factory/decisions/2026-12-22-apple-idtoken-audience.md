# Apple idToken audience

Recorded 2026-12-22 by the software factory, job `78a736ec-1159-4a7b-bb7c-2282b35c5c0f`.

## Context

An Apple token made on the phone names the app's bundle id as its audience, and there is a live and a staging app.

## Decision

appleAudience({clientId, appBundleIdentifier}) in apps/api/src/auth/auth.ts gives APPLE_APP_BUNDLE_ID (if set), co.uk.sidequest, co.uk.sidequest.staging and the client id, without repeats, and is passed to Better Auth as the Apple provider's audience. The two bundle ids are appBundleIds in auth.ts and must match ios.bundleIdentifier in apps/mobile/app.config.ts.

## Consequences

If the app's bundle id changes, change appBundleIds too. Tests can tell an on provider from an off one without the network: a token that is not a JWT answers 401 INVALID_TOKEN when on and 404 PROVIDER_NOT_FOUND when off.
