# The shown 'now' moves on at midnight

Recorded 2026-12-22 by the software factory, job `4d5ecf50-0443-42a3-b42c-cfbc93b05d88`.

## Context

useListings().now only changed when listings were fetched, so an app left open overnight would keep yesterday's free picks count.

## Decision

ServerListings checks every 30 seconds and updates now when ukDate (exported from packages/shared) has changed. Sample data keeps its fixed Friday.

## Consequences

Within a day, now still only changes on a fetch. Tests can pick the day with a server address and jest.useFakeTimers({now}).
