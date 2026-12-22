# Starter text in the App Store listing

Recorded 2026-12-22 by the software factory, job `64ed4392-de8f-4a63-8ab4-7f7da66ef09b`.

## Context

The template's listing has placeholder sentences that must never reach Apple.

## Decision

scripts/store-check.mjs refuses the phrases in STARTER_TEXT anywhere in the file, and keywords that are only 'app'.

## Consequences

If a store file gets new placeholder text, add its phrase to STARTER_TEXT.
