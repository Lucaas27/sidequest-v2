# Apple and Google windows are stood in for in every mobile test

Recorded 2026-12-22 by the software factory, job `cba40a92-5c28-4a83-b64d-9d5c489d552b`.

## Context

expo-apple-authentication, expo-web-browser and expo-crypto have no native part in jest.

## Decision

jest.setup.ts mocks them with apps/mobile/src/test/provider-sign-in.fake.ts. Set provider.apple or provider.google to {email}, 'cancel', 'refuse' or 'break'; provider.hold keeps a window open. server({...allOn, apple: true, google: true}) accepts their tokens and also answers as Google's token address. Set EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID in the test to see the Google button.

## Consequences

Do not mock these modules again in a test file. New calls to them must be added to the fake.
