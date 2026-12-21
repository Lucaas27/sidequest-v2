import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Icon } from "./icon.tsx";
import { bodyFont, useTheme } from "./theme.tsx";

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  /** Icon before the label, such as the filters icon. */
  icon?: LucideIcon;
  /** Icon after the label, such as the down arrow on a menu chip. */
  trailingIcon?: LucideIcon;
  testID?: string;
  /** What a screen reader says, when the label alone is not enough ('Change An evening'). */
  accessibilityLabel?: string;
};

/** A pill-shaped filter, 44 tall. Selected chips use the chip-on colours. */
export function Chip({ label, selected = false, onPress, icon, trailingIcon, testID, accessibilityLabel }: ChipProps) {
  const theme = useTheme();
  const fg = selected ? theme.onChipOn : theme.text;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        selected
          ? { backgroundColor: theme.chipOn, borderColor: theme.chipOn }
          : { backgroundColor: theme.card, borderColor: theme.line },
      ]}
    >
      {icon ? <Icon icon={icon} size={16} color={fg} /> : null}
      <Text style={[styles.label, { color: fg, fontWeight: selected ? "700" : "500" }]}>{label}</Text>
      {trailingIcon ? <Icon icon={trailingIcon} size={16} color={fg} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space[1],
    minHeight: 44,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth,
  },
  label: { fontFamily: bodyFont, fontSize: fontSize.sm },
});
