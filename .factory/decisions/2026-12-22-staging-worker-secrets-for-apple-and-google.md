# Staging Worker secrets for Apple and Google

Recorded 2026-12-22 by the software factory, job `78a736ec-1159-4a7b-bb7c-2282b35c5c0f`.

## Context

setup-staging.yml copies repository secrets to the staging API Worker.

## Decision

APPLE_CLIENT_ID, APPLE_CLIENT_SECRET, APPLE_APP_BUNDLE_ID, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are each put with wrangler secret put only when set, with an '<NAME> is not set; ...' line otherwise. scripts/workflows.test.mjs checks this and checks that setup-production.yml does not mention them.

## Consequences

Putting these on the live API needs the owner, because setup-production.yml is owner-only. To check the secrets step without GitHub, pull its run script out of the YAML and run it with a stand-in npx on PATH that prints its arguments.
