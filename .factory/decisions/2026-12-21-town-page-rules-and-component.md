# Town page rules and component

Recorded 2026-12-21 by the software factory, job `f35fe625-48e8-49be-9a31-52e600adcbe6`.

## Context

Job 1 of 'Town pages on the website' built the page with sample data.

## Decision

town-page.logic.ts: townFromSlug(slug, towns) matches the slug exactly; townPageListings(listings, town, now) keeps matchesDay 'weekend' listings within 25 km of the town centre, sorts with sortListings from the centre, caps at 40 and maps with siteCard; townPageText(town, now) gives {title, dates, description}, dates from weekendInWords(now) ('Saturday 19 and Sunday 20 December', only Sunday on a Sunday, both months across a month end). TownPage({town, cards, text, links, state, name?}) is hook-free and carries its own <style>; state 'full' shows cards, 'empty' and 'error' show a message.

## Consequences

The server handler should call these three functions and pass state 'error' when a listings source failed, 'empty' when there are no cards. Screen tests use renderToString and read the HTML back with DOMParser (jsdom).
