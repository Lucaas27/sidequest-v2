# How the /listings route is built and tested

Recorded 2026-12-21 by the software factory, job `16c8f25e-9aca-48ad-abb4-f3123b19dcc4`.

## Context

The listings page needs a cache, the clock and outside calls, and tests must not touch the real Skiddle or share saved replies.

## Decision

listingsRoute({key, affiliateTag, fetch, cache, now}) in apps/api/src/features/listings/listings.route.ts takes everything from outside as options. createApp(env, {fetch}) passes env.SKIDDLE_API_KEY, SKIDDLE_AFFILIATE_TAG, caches.default and new Date(). Tests give each case its own real cache with caches.open('listings-test-N') and a stand-in fetch returning skiddle.fixture.json. Bad input answers 400 {error: 'bad_query', message}. Failed replies are not cached; ok and off replies are cached for 30 minutes under lat/lng toFixed(2) and km.

## Consequences

The Viator job adds its own key and source to the same options and sets sources.viator; it is hard-coded 'off' for now. caches.default needs a cast in index.ts because the DOM types are also loaded in apps/api.
