# GET /listings sends its own Age header

Recorded 2026-12-22 by the software factory, job `1601c6cf-0e20-4abf-84b7-4138f9f7cb8d`.

## Context

Cloudflare's cache used to add Age to a kept answer. The route now builds a new response from listingsNear, so that header would be lost and phones could keep an answer for nearly an hour.

## Decision

The route works out Age from fetchedAt and the current time, beside max-age=1800.

## Consequences

Keep fetchedAt as the time the providers were asked, and keep the Age header if the route changes.
