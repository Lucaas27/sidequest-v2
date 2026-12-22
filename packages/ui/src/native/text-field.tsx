import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Body } from "./text.tsx";
import { bodyFont, useTheme } from "./theme.tsx";

type TextFieldProps = Omit<TextInputProps, "style" | "accessibilityLabel"> & {
  /** The words above the field, also read out by a screen reader. */
  label: string;
  /** What is wrong with what was typed, shown under the field, or null. */
  error?: string | null;
};

/** One line to type in, 48 tall, with its name above it and any problem below it. */
export function TextField({ label, error, ...input }: TextFieldProps) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <Body size="sm" style={styles.label}>
        {label}
      </Body>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={theme.textSecondary}
        style={[
          styles.input,
          { backgroundColor: theme.background, borderColor: error ? theme.primary : theme.line, color: theme.text },
        ]}
      />
      {error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Body size="sm" style={{ color: theme.primary }}>
            {error}
          </Body>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space[2] },
  label: { fontWeight: "600" },
  input: {
    minHeight: 48,
    borderWidth,
    borderRadius: radius.thumb,
    paddingHorizontal: space[4],
    fontFamily: bodyFont,
    fontSize: fontSize.md,
  },
});
