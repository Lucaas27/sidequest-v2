import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Icon } from "./icon.tsx";
import { bodyFont, useTheme } from "./theme.tsx";

type ButtonProps = { label: string; onPress?: () => void; icon?: LucideIcon; testID?: string };

/** The quieter action beside a main one: a card-coloured pill with a 1 px line, 48 tall. */
export function SecondaryButton({ label, onPress, icon, testID }: ButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.button, { backgroundColor: theme.card, borderColor: theme.line }]}
    >
      {icon ? <Icon icon={icon} color={theme.text} /> : null}
      <Text style={[styles.label, { color: theme.text }]}>{label}</Text>
    </Pressable>
  );
}

/** A red text link such as 'Join free' or 'See all', 44 tall so it is easy to tap. */
export function TextButton({ label, onPress, testID }: Omit<ButtonProps, "icon">) {
  const theme = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={styles.link}>
      <Text style={[styles.label, { color: theme.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "stretch",
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[5],
    borderRadius: radius.pill,
    borderWidth,
  },
  link: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space[1] },
  label: { fontFamily: bodyFont, fontSize: fontSize.md, fontWeight: "700" },
});
