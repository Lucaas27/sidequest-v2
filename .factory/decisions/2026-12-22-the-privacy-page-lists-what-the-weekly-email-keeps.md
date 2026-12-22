# The privacy page lists what the weekly email keeps

Recorded 2026-12-22 by the software factory, job `b8c9996b-43b7-4a3e-b338-131e28b8ce85`.

## Context

People need to know what is kept for the weekly email, and the table can grow.

## Decision

The weekly email section in apps/api/src/features/pages/privacy.ts names the choice, town, week last sent, time of the last change and the private code for the unsubscribe link. pages.route.test.ts checks the main points by section heading.

## Consequences

If weekly_email starts keeping something new about a person, or the labels Weekly email or Delete my account change in Profile, update the privacy page and its test in the same job.
