# Breaking the sign-in sheet on purpose

Recorded 2026-12-22 by the software factory, job `0e981f52-b157-4b7e-aaa9-7e987687cfb0`.

## Context

The Done button on the sheet's signed-in step runs onSubmit. onClose is only the sheet's own close.

## Decision

To show that a test catches a sheet that stays open after Done, break onSubmit in profile.screen.tsx. Breaking onClose changes nothing for Done.

## Consequences

A break that does not make the test fail may be in the wrong place, so check that first.
