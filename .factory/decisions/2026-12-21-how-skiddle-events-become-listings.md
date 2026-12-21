# How Skiddle events become listings

Recorded 2026-12-21 by the software factory, job `69ac763a-dc0f-4914-a14c-0fe37c743a0f`.

## Context

Skiddle's reply varies: entryprice can be '', '0', '7.50', 'Free', 'GBP 21.50 - GBP 74.50' or 'From '; ticketpricing {minPrice, maxPrice} is often there instead; minage is text; there is no date-added field.

## Decision

skiddleToListing(event, {affiliateTag, now: Date}) in apps/api/src/features/listings/skiddle.logic.ts reads entryprice first, then ticketpricing; no price at all drops the event. Moods come from a table by EventCode; FEST and SPORT are outdoor; ages is 'Ages N and over' for any minage, adultsOnly only for 18+. Left out: EventCode FILM, venue type or genre naming cinema/film, cancelled, no coordinates (or 0,0), no https photo. addedAt is now. Photo prefers xlargeimageurl.

## Consequences

The /listings route calls SkiddleSearchReply.parse on the reply, then skiddleToListing on each result, dropping nulls. Skiddle's search takes eventcode values such as LIVE, CLUB, FEST, KIDS, FILM, SPORT; CINEMA is rejected as an invalid code.
