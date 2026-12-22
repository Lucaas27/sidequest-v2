import { radius, space } from "@app/ui";
import { Body, Icon, TextButton, useTheme } from "@app/ui/native";
import { BellOff } from "lucide-react-native";
import { StyleSheet, View } from "react-native";

// The note on Profile and Saved when the phone refuses notifications, with a way to its settings. No mockup has it;
// it is built from the Saved tab's quiet panel, body text and text button.
export function RemindersOffNote({ text, onOpenSettings }: { text: string; onOpenSettings: () => void }) {
  const theme = useTheme();
  return (
    <View testID="reminders-off" style={[styles.note, { backgroundColor: theme.quiet }]}>
      <Icon icon={BellOff} size={20} color={theme.primary} />
      <View style={styles.text}>
        <Body size="sm">{text}</Body>
        <TextButton label="Open settings" onPress={onOpenSettings} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space[3],
    borderRadius: radius.card,
    paddingTop: space[3],
    paddingHorizontal: space[4],
    paddingBottom: space[1],
  },
  text: { flex: 1 },
});
