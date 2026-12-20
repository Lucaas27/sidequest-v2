import { createContext, type ReactNode, useContext } from "react";
import { Platform, useColorScheme } from "react-native";
import { fonts, type Scheme, type Theme, themeFor } from "../theme.ts";

const SchemeOverride = createContext<Scheme | null>(null);

/** Forces light or dark for the pieces inside it, such as the developer screen's preview. */
export function SchemeProvider({ scheme, children }: { scheme: Scheme | null; children: ReactNode }) {
  return <SchemeOverride.Provider value={scheme}>{children}</SchemeOverride.Provider>;
}

/** The phone's light or dark setting, unless a SchemeProvider above forces one. */
export function useScheme(): Scheme {
  const forced = useContext(SchemeOverride);
  const phone = useColorScheme();
  return forced ?? (phone === "dark" ? "dark" : "light");
}

/** The approved colours for the current light or dark setting. */
export function useTheme(): Theme {
  return themeFor(useScheme());
}

function pick(family: { ios: string; android: string; web: string }): string {
  return Platform.select({ ios: family.ios, android: family.android, default: family.web });
}

export const headingFont = pick(fonts.heading);
export const bodyFont = pick(fonts.body);
