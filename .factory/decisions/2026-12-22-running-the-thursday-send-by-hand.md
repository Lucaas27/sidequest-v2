# Running the Thursday send by hand

Recorded 2026-12-22 by the software factory, job `5ca1d320-3d4b-4c9d-a34b-09c19f704e01`.

## Context

The send works only on Thursday 08:00 to 11:59 UK time, and wrangler's /__scheduled page always uses the present time.

## Decision

With wrangler dev running, open /cdn-cgi/handler/scheduled?time=<milliseconds> with the time of a Thursday morning. scheduled() uses controller.scheduledTime as now. To catch the emails, use an entry file outside the repository that imports apps/api/src/index.ts and sends api.resend.com calls to a small local server, with RESEND_API_KEY set to any text.

## Consequences

One request does one step: the first prepares a town, the next sends. Never try it with a real RESEND_API_KEY and real addresses.
