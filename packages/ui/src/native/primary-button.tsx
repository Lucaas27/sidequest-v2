import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Icon } from "./icon.tsx";
import { bodyFont, useTheme } from "./theme.tsx";

type ButtonProps = {
  label: string;
  onPress?: () => void;
  icon?: LucideIcon;
  /** Where the icon sits: before the words (default) or after them, as on "Book on Viator". */
  iconPosition?: "start" | "end";
  /** Stretch to the full width. */
  block?: boolean;
  testID?: string;
};

function PillButton({
  label,
  onPress,
  icon,
  iconPosition = "start",
  block = false,
  testID,
  background,
  border,
  foreground,
}: ButtonProps & { background: string; border: string; foreground: string }) {
  const shape = icon ? <Icon icon={icon} color={foreground} /> : null;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.button,
        { backgroundColor: background, borderColor: border },
        block ? styles.block : styles.inline,
      ]}
    >
      {iconPosition === "start" ? shape : null}
      <Text style={[styles.label, { color: foreground }]}>{label}</Text>
      {iconPosition === "end" ? shape : null}
    </Pressable>
  );
}

/** The one main action on a screen: a pill in the primary colour, 48 tall. */
export function PrimaryButton(props: ButtonProps) {
  const theme = useTheme();
  return <PillButton {...props} background={theme.primary} border={theme.primary} foreground={theme.onPrimary} />;
}

/** A quieter action beside the main one: a card-coloured pill with a 1 px line, 48 tall, full width unless block is false. */
export function SecondaryButton({ block = true, ...props }: ButtonProps) {
  const theme = useTheme();
  return <PillButton {...props} block={block} background={theme.card} border={theme.line} foreground={theme.text} />;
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
