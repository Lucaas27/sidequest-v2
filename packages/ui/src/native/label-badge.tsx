import { StyleSheet, Text, View } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { bodyFont, useTheme } from "./theme.tsx";

/** A label such as "Family" or "Free". The "free" tone is outlined in the secondary colour. */
export type Badge = { text: string; tone?: "plain" | "free" };

export function LabelBadge({ text, tone = "plain" }: Badge) {
  const theme = useTheme();
  const free = tone === "free";
  return (
    <View
      style={[
        styles.badge,
        free
          ? { borderColor: theme.secondary, backgroundColor: "transparent" }
          : { borderColor: theme.quiet, backgroundColor: theme.quiet },
      ]}
    >
      <Text style={[styles.text, { color: free ? theme.secondary : theme.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.pill, borderWidth, paddingHorizontal: space[2], paddingVertical: 1 },
  text: { fontFamily: bodyFont, fontSize: fontSize.xs, fontWeight: "600", lineHeight: 18 },
});
