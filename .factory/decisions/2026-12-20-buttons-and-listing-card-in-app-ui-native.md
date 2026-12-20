# Buttons and listing card in @app/ui/native

Recorded 2026-12-20 by the software factory, job `2a2fec10-7935-4f97-863a-a3566834776f`.

## Context

Explore needed an outlined button and red text links, and the listing card nested its heart button inside the card's own button, which the web build warns about.

## Decision

@app/ui/native now exports SecondaryButton (card-coloured outlined pill, 48 tall, full width) and TextButton (red bold text, 44 tall). ListingCard's outer View keeps testID 'listing-card'; the tap area inside it is testID 'listing-card-open', and the heart is a sibling laid over the photo.

## Consequences

Use these instead of styling buttons in a screen. Tests that press a card can press its title text.
