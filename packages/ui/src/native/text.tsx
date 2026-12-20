import type { ReactNode } from "react";
import { type StyleProp, Text, type TextStyle } from "react-native";
import { fontSize, lineHeight } from "../tokens.ts";
import { bodyFont, headingFont, useTheme } from "./theme.tsx";

const headingSizes = { 1: fontSize.xxl, 2: fontSize.xl, 3: fontSize.lg } as const;

type TextProps = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };

/** A heading in the system serif, semibold. Level 1 is 32, 2 is 24, 3 is 20. */
export function Heading({ level = 1, children, style, numberOfLines }: TextProps & { level?: 1 | 2 | 3 }) {
  const theme = useTheme();
  const size = headingSizes[level];
  return (
    <Text
      accessibilityRole="header"
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: headingFont,
          fontWeight: "600",
          fontSize: size,
          lineHeight: Math.round(size * lineHeight.heading),
          color: theme.text,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Body text in the system sans. "secondary" is the quieter text colour. */
export function Body({
  tone = "primary",
  size = "md",
  children,
  style,
  numberOfLines,
}: TextProps & { tone?: "primary" | "secondary"; size?: "xs" | "sm" | "md" }) {
  const theme = useTheme();
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          fontFamily: bodyFont,
          fontSize: fontSize[size],
          lineHeight: Math.round(fontSize[size] * lineHeight.body),
          color: tone === "secondary" ? theme.textSecondary : theme.text,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
