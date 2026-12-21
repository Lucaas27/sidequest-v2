# Front page town tiles and the All towns list

Recorded 2026-12-21 by the software factory, job `cfaed543-af64-40ea-8341-d8517437dc3d`.

## Context

Job 5 of 'Town pages on the website' made the front page link to every town page.

## Decision

landing.logic.ts has townLinks(towns) ({slug, name, href '/whats-on/<slug>'}), allTownLinks(towns) (sorted by name, en-GB), tileTowns(towns) (the eight mockup towns in mockup order, picked from ukTowns()) and townTiles(towns, listings | null, now). With listings each tile reads its weekend count; with null it reads 'What’s on this weekend' (curly apostrophe, like the heading). LandingScreen takes listings?: Listing[] | null: left out means the sample data, null means none. The All towns list is a nav labelled 'All towns' inside the 'What’s on near you' section.

## Consequences

When the front page gets real counts (for example from /town-counts.json), feed them into townTiles instead of the sample listings. Tests that look for tile links must scope to the first list in the section, because the All towns list also has a Leeds link. The developer page has a 'Front page: no sample data' button for the no-count state.
