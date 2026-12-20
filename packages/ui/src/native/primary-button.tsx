import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Icon } from "./icon.tsx";
import { bodyFont, useTheme } from "./theme.tsx";

type PrimaryButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: LucideIcon;
  /** Stretch to the full width. */
  block?: boolean;
  testID?: string;
};

/** The one main action on a screen: a pill in the primary colour, 48 tall. */
export function PrimaryButton({ label, onPress, icon, block = false, testID }: PrimaryButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.button,
        { backgroundColor: theme.primary, borderColor: theme.primary },
        block ? styles.block : styles.inline,
      ]}
    >
      {icon ? <Icon icon={icon} color={theme.onPrimary} /> : null}
      <Text style={[styles.label, { color: theme.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[5],
    borderRadius: radius.pill,
    borderWidth,
  },
  inline: { alignSelf: "flex-start" },
  block: { alignSelf: "stretch" },
  label: { fontFamily: bodyFont, fontSize: fontSize.md, fontWeight: "700" },
});
