# How Apple’s reviewer signs in

Recorded 2026-12-22 by the software factory, job `efae263b-9c00-47ad-ba20-6a064e422ac5`.

## Context

review.demoRequired is true, so store-submit.mjs adds app-review@example.com and the code to a temporary listing.

## Decision

review.notes in store.config.json give the steps in the exact words of the sign-in sheet, and never a code. A test in store-check.test.mjs compares the words with profile.logic.ts.

## Consequences

When the sign-in sheet’s buttons change, change the notes too. To run the metadata lint, use listingWithContact from store-submit.mjs to make the stand-in file, since demoRequired now needs a user name and password.
