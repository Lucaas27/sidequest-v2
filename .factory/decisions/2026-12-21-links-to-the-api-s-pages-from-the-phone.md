# Links to the API's pages from the phone

Recorded 2026-12-21 by the software factory, job `e8ab59da-5614-4d14-bfd8-e747c64060c5`.

## Context

Privacy and Help open the API's /privacy and /support pages.

## Decision

aboutLinks(process.env.EXPO_PUBLIC_API_URL) in profile.logic.ts builds the addresses, and use-profile.ts opens them with Linking.openURL. Without an API address the rows are shown disabled. Jest tests set process.env.EXPO_PUBLIC_API_URL at the top of the test file. Expo's app version is missing in Jest (Constants.expoConfig.version), so screen tests do not check the exact version number.

## Consequences

Start the local web server with EXPO_PUBLIC_API_URL set to see working links. On the web, a React Native Switch shows up twice with role switch; in Playwright, find it by input[aria-label=...].
