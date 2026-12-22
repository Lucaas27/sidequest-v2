# The privacy page lists everything kept or sent

Recorded 2026-12-22 by the software factory, job `0f1beed2-3f3a-4707-bc12-2154d4c4ccb7`.

## Context

The page must match the code, and changes to the code can make it untrue.

## Decision

privacy.ts has one section per topic, plus Who sees it and How long we keep things. Each has a test. lastChanged at the top holds the date.

## Consequences

A job that keeps or sends something new about a person, adds an outside company, or changes a time limit must change the page, its test and lastChanged. app-privacy.md and the Google Play data safety answers should agree with it.
