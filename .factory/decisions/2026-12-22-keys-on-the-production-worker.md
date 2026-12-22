# Keys on the production Worker

Recorded 2026-12-22 by the software factory, job `efae263b-9c00-47ad-ba20-6a064e422ac5`.

## Context

Set up production must copy the live keys, but the repository secrets VIATOR_API_KEY and GOOGLE_CLIENT_ID belong to the test version.

## Decision

setup-production.yml, step secrets, copies RESEND_API_KEY, MAIL_FROM, SKIDDLE_API_KEY, SKIDDLE_AFFILIATE_TAG and APPLE_CLIENT_ID under the same name, VIATOR_PRODUCTION_API_KEY as VIATOR_API_KEY and GOOGLE_PRODUCTION_CLIENT_ID as GOOGLE_CLIENT_ID. A missing one gives a line with the repository secret name. The list productionKeys in scripts/workflows.test.mjs holds the names and messages, and the test runs the real step with a stand-in npx.

## Consequences

Add a new live key to the step and to productionKeys. release.yml still has to pass GOOGLE_PRODUCTION_CLIENT_ID as EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID before the live app shows a Google button. This replaces the earlier rule that setup-production.yml does not mention these.
