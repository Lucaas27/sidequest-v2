# Proof of the phone against a local server

Recorded 2026-12-21 by the software factory, job `5c8eee79-b10c-43b3-9382-b19702e23801`.

## Context

Screenshots of real listings need the API and the Expo web server together.

## Decision

Start wrangler dev for apps/api with --var SKIDDLE_API_KEY:$SKIDDLE_API_KEY and its own --persist-to, then start Expo web with EXPO_PUBLIC_API_URL=http://localhost:<api port> and --clear. The /listings reply carries Access-Control-Allow-Origin: * so the web app can read it. For a 'network off' proof, use Playwright page.route('**/listings**', r => r.abort('internetdisconnected')) and reload: the kept copy shows. Run Playwright scripts with PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers and require('/usr/local/lib/node_modules/playwright').

## Consequences

Without PLAYWRIGHT_BROWSERS_PATH, Playwright says its browser is missing.
