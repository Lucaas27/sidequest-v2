# Testing the map drag

Recorded 2026-12-21 by the software factory, job `bc442309-bf1d-4b0d-bce8-f2d722a83f7f`.

## Context

PanResponder drags are hard to fire in Jest, and screen-reader users cannot drag.

## Decision

The map layer (testID 'map', label 'Map of <area>') has accessibility actions north, south, east and west that move it half a screen. Tests fire them with fireEvent(screen.getByTestId('map'), 'accessibilityAction', { nativeEvent: { actionName: 'north' } }). In Jest the map size is defaultMapSize (390 by 480) because onLayout does not run. Pins have testID 'map-pin' and the label '<price>: <title>'; the chosen pin's card has testID 'map-card'. In a browser, Playwright can drag with page.mouse.

## Consequences

Keep these actions when changing the map. The map screen sets userSelect none so a mouse drag on the web does not select text.
