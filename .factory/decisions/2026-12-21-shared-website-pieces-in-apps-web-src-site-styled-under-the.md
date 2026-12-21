# Shared website pieces in apps/web/src/site, styled under the class 'site'

Recorded 2026-12-21 by the software factory, job `f35fe625-48e8-49be-9a31-52e600adcbe6`.

## Context

The front page and town pages share the logo, icons, cards, store buttons, footer and base CSS.

## Decision

apps/web/src/site has loop-mark.tsx, icon.tsx, listing-card.tsx (ListingCard({card})), store-buttons.tsx (StoreButtons({links, id})), site-footer.tsx (SiteFooter({name, children})), site.logic.ts (downloadButtons, StoreLinks, SiteCard, siteCard(listing, from, now)) and site.styles.ts (siteCss() plus px, line, wide, max). A page's root element has className 'site <page>' (front page 'site lp', town page 'site tp'); its own CSS function returns siteCss() followed by rules scoped to its own class.

## Consequences

Changing a rule in siteCss() changes every website page. Moving CSS was checked by comparing before and after screenshots byte for byte at 390 and 1280 wide; do the same after any future move.
