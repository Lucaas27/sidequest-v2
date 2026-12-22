# Join free opens Profile with link=join

Recorded 2026-12-22 by the software factory, job `4d5ecf50-0443-42a3-b42c-cfbc93b05d88`.

## Context

Explore and the locked details page must open the sign-in sheet, which lives in the Profile feature, and features may not import each other.

## Decision

Go to {pathname: '/profile', params: {link: 'join'}}. linkedForm in profile.logic.ts turns it into the sheet's first step and Profile clears the address afterwards. From a tab use router.navigate; from a page above the tabs use router.dismissTo so a second set of tabs is not stacked.

## Consequences

Any new Join free button should use the same address. After Join free on a locked page, that details page is closed.
