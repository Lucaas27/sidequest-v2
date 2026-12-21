import { Pressable, StyleSheet, Text } from "react-native";
import { fontSize, space } from "../tokens.ts";
import { bodyFont, useTheme } from "./theme.tsx";

type ButtonProps = { label: string; onPress?: () => void; testID?: string };

/** A red text link such as 'Join free' or 'See all', 44 tall so it is easy to tap. */
export function TextButton({ label, onPress, testID }: ButtonProps) {
  const theme = useTheme();
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={styles.link}>
      <Text style={[styles.label, { color: theme.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space[1] },
  label: { fontFamily: bodyFont, fontSize: fontSize.md, fontWeight: "700" },
});
