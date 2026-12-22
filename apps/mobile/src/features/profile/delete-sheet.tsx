import { space } from "@app/ui";
import { Body, PrimaryButton, Sheet, TextButton, useTheme } from "@app/ui/native";
import { StyleSheet, View } from "react-native";
import type { DeleteSheetView } from "./profile.logic";

export type DeleteSheetProps = {
  view: DeleteSheetView & { open: boolean };
  onDelete: () => void;
  onClose: () => void;
};

// Asks once before the account is deleted. No mockup has it; it is built from the other sheets, buttons and tokens.
export function DeleteSheet({ view, onDelete, onClose }: DeleteSheetProps) {
  const theme = useTheme();
  return (
    <Sheet
      visible={view.open}
      title={view.title}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <PrimaryButton label={view.button} block onPress={onDelete} />
          {view.back ? (
            <View style={styles.back}>
              <TextButton label={view.back} onPress={onClose} />
            </View>
          ) : null}
        </View>
      }
    >
      {view.lines.map((line) => (
        <Body key={line} tone="secondary">
          {line}
        </Body>
      ))}
      {view.error ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Body style={{ color: theme.primary }}>{view.error}</Body>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space[1] },
  back: { alignItems: "center" },
});
