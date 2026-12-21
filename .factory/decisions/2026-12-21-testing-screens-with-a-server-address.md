# Testing screens with a server address

Recorded 2026-12-21 by the software factory, job `5c8eee79-b10c-43b3-9382-b19702e23801`.

## Context

Screen and store tests need the server path without the internet.

## Decision

Set process.env.EXPO_PUBLIC_API_URL in the test (and delete it in afterAll or finally), then jest.spyOn(globalThis, 'fetch') with a stand-in returning {ok: true, status: 200, json: async () => reply} where reply is {listings: sampleListings(), fetchedAt, sources}. A never-resolving promise shows loading; a rejected one shows error. Silence console.warn, since a failed ask warns.

## Consequences

Response is not needed in the jest-expo environment; a plain object cast to Response is enough.
