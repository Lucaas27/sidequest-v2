# Listings keys on the staging Worker

Recorded 2026-12-21 by the software factory, job `b470ad0c-0542-4e3c-9829-1d587c97ec72`.

## Context

Staging needs the Skiddle and Viator keys, which the owner adds as GitHub repository secrets.

## Decision

setup-staging.yml 'Set the Worker secrets' puts SKIDDLE_API_KEY, SKIDDLE_AFFILIATE_TAG and VIATOR_API_KEY with wrangler secret put only when each is non-empty, else echoes '<NAME> is not set; ...'. scripts/workflows.test.mjs checks the exact if/put/else/echo/fi lines for each. The README section 'Keys for real listings' lists them.

## Consequences

A new optional Worker key follows the same five-line pattern and is added to the list in that test and the README. The owner reruns setup-staging.yml by hand after adding a secret. To prove the step locally, extract its run script with the yaml package and run it with a stub npx first on PATH.
