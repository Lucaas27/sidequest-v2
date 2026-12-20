# Phone app in a browser for screenshots

Recorded 2026-12-20 by the software factory, job `2a2fec10-7935-4f97-863a-a3566834776f`.

## Context

Proofs need phone-width screenshots of phone screens, and several jobs run on the same machine at once.

## Decision

cd apps/mobile && CI=1 npx expo start --web --port <free port> serves the app; port 8089 is often taken by another job's server, so check with curl and pick another (8197 worked). Open /dev for the developer screen. With CI=1 Metro does not reload, so restart it after edits. ps and pgrep are not installed: find your own server by reading /proc/<pid>/cmdline and stop only the one whose path is your workspace. For dark shots use Playwright with colorScheme 'dark'; the arm64 headless shell is /opt/pw-browsers/chromium_headless_shell-1259/chrome-headless-shell-linux-arm64/chrome-headless-shell.

## Consequences

react-native-web and @expo/metro-runtime stay in apps/mobile. Jest maps lucide-react-native to its CommonJS build in apps/mobile/package.json. Never stop another job's Expo server.
