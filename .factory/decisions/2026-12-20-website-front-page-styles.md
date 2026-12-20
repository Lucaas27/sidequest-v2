# Website front page styles

Recorded 2026-12-20 by the software factory, job `f1aab6cc-9a61-4fc3-b3cc-16222c7d4a75`.

## Context

The website front page must match design/website.html in light and dark, without typed-in colours.

## Decision

apps/web/src/features/landing/landing.styles.ts builds the page's CSS from the @app/ui tokens as one string, rendered in a <style> tag by the screen. Colours are CSS variables (--bg, --card, --text, ...) with a prefers-color-scheme: dark block that swaps in darkColors. Classes sit under the .lp wrapper; the wide layout starts at breakpoint.wide (900 px).

## Consequences

New website pages can copy this pattern. For dark screenshots use Playwright with colorScheme 'dark'; the repository's Playwright is newer than the browser in /opt/pw-browsers, so pass executablePath to the chromium_headless_shell-1259 binary there.
