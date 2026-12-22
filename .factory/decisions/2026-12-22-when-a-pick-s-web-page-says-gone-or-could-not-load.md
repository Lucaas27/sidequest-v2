# When a pick's web page says gone or could not load

Recorded 2026-12-22 by the software factory, job `d49d1833-710a-4c48-9089-0936f2e0d146`.

## Context

A pick can be missing because it was taken down or because a provider did not answer.

## Decision

pickPageState in apps/web/src/features/town-page/pick-page.logic.ts answers 404 only when every source that is on answered. If any source failed and the pick was not found, it answers 503. A pick that was found always shows. An address with bad percent-encoding or an unknown town gets the town page's own 404.

## Consequences

This is broader than the phone, which looks only at the source named in the id. The gone page says 'It is no longer listed. It may be over, sold out or cancelled.' instead of the mockup's words, because people open old emails after the event.
