# Testing an app link with renderRouter

Recorded 2026-12-22 by the software factory, job `550f2a31-8666-4f4c-9755-a73b5e6841c7`.

## Context

renderRouter treats initialUrl as a web address, so sidequest-v2://listing/<id> loses 'listing' and shows Unmatched Route.

## Decision

Pass '/' + extractExpoPathFromURL([], url) from expo-router/build/fork/extractPathFromURL, the code that reads links on the phone. See details-link.screen.test.tsx.

## Consequences

Fix the clock with jest.useFakeTimers({now}) before renderRouter when Explore must show a listing, and give the listing a place inside the chosen town.
