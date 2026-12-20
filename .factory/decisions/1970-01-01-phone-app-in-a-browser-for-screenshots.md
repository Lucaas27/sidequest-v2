# Phone app in a browser for screenshots

Recorded 1970-01-01 by the software factory, job `a5d75412-5b63-480d-b61e-9ab4309045d6`.

## Context

Proofs need phone-width screenshots of phone screens.

## Decision

cd apps/mobile && CI=1 npx expo start --web --port 8089 serves the app; open /dev for the Pieces preview. With CI=1 Metro does not reload, so restart it after edits. For dark screenshots use Playwright with colorScheme 'dark' (factory-screenshot has no dark option).

## Consequences

react-native-web and @expo/metro-runtime stay in apps/mobile. Jest maps lucide-react-native to its CommonJS build in apps/mobile/package.json.
