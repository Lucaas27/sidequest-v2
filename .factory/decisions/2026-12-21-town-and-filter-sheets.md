# Town and filter sheets

Recorded 2026-12-21 by the software factory, job `c0a29027-3a2c-45ca-b82c-9b30053ccb46`.

## Context

Explore and Profile both pick a town and set filters.

## Decision

@app/ui/native exports TownSheet (towns as {slug, name, detail, selected}, useLocation, note, onPick, onToggleLocation, onClose) and FilterSheet (title, groups, doneLabel, onChoose(key, value), onClose). They are React Native Modals; the panel has testID 'sheet', town rows testID 'town-row', the switch is role 'switch' named 'Use my location', and the close button is named 'Close'. The words and lists come from @app/shared: filterChoices(filters) gives the groups, chooseFilter(filters, key, value) applies a tap (moods toggle), townChoices(towns, location, selectedSlug) gives the rows nearest first.

## Consequences

Profile should reuse these with the same shared functions. On the web a closed sheet stays in the page for a moment while it slides away, so Playwright should wait for testID 'sheet' to be detached before tapping again.
