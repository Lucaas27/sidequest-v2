import { colors, darkColors } from "./tokens.ts";

export type Scheme = "light" | "dark";

/** One colour set: the same names in light and dark, so a screen can switch between them. */
export type Theme = { readonly [K in keyof typeof colors]: string };

const themes: Record<Scheme, Theme> = { light: colors, dark: darkColors };

/** The approved colours for the phone's or browser's light or dark setting. */
export function themeFor(scheme: Scheme): Theme {
  return themes[scheme];
}

/**
 * Font families from design/style.md: headings in the system serif, text in the system sans.
 * The web stacks are the ones the approved mockups use.
 */
export const fonts = {
  heading: {
    ios: "ui-serif",
    android: "serif",
    web: '"New York", ui-serif, "Iowan Old Style", "Noto Serif", Georgia, serif',
  },
  body: {
    ios: "System",
    android: "sans-serif",
    web: '-apple-system, system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
} as const;
