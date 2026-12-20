# Store links on the website

Recorded 2026-12-20 by the software factory, job `f1aab6cc-9a61-4fc3-b3cc-16222c7d4a75`.

## Context

The front page has App Store and Google Play buttons before the app is in either store.

## Decision

storeLinks in apps/web/src/store-links.ts is { appStore, googlePlay }, each an https address or null. downloadButtons gives {store, lead, text, href}; with no link it reads 'Coming soon on the App Store' / 'Coming soon on Google Play' and the screen shows a disabled button, with a link it reads 'Download on the App Store' / 'Get it on Google Play'. The App Store link is still looked up from Apple by bundle ID; Google Play has no lookup.

## Consequences

Set googlePlay by hand when the Android app is listed. Tests find the buttons by role and name (button when coming soon, link when live).
