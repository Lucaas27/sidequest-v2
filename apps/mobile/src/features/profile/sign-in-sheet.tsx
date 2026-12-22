import { space } from "@app/ui";
import { Body, PrimaryButton, Sheet, TextButton, TextField } from "@app/ui/native";
import { StyleSheet, View } from "react-native";
import type { SignInSheetView } from "./profile.logic";

export type SignInSheetProps = {
  view: SignInSheetView & { open: boolean };
  onType: (text: string) => void;
  onSubmit: () => void;
  onBack: () => void;
  onClose: () => void;
};

// The sign-in sheet on Profile. No mockup has it; it is built from the other sheets, buttons and tokens.
// It is one sheet for every step, so the words change in place instead of one sheet closing and another opening.
export function SignInSheet({ view, onType, onSubmit, onBack, onClose }: SignInSheetProps) {
  return (
    <Sheet
      visible={view.open}
      title={view.title}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          <PrimaryButton label={view.button} block onPress={onSubmit} />
          {view.back ? (
            <View style={styles.back}>
              <TextButton label={view.back} onPress={onBack} />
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
      {view.kind === "email" ? (
        <TextField
          key="email"
          label="Email"
          value={view.value}
          error={view.error}
          onChangeText={onType}
          onSubmitEditing={onSubmit}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="send"
        />
      ) : null}
      {view.kind === "code" ? (
        <TextField
          key="code"
          label="6-digit code"
          value={view.value}
          error={view.error}
          onChangeText={onType}
          onSubmitEditing={onSubmit}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
        />
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  footer: { gap: space[1] },
  back: { alignItems: "center" },
});
