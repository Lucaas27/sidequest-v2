import { space } from "@app/ui";
import { Body, PrimaryButton, Sheet, TextButton, TextField, useTheme } from "@app/ui/native";
import { StyleSheet, View } from "react-native";
import type { Provider } from "../../store/account";
import type { SignInSheetView } from "./profile.logic";
import { ProviderButton } from "./provider-button";

export type SignInSheetProps = {
  view: SignInSheetView & { open: boolean };
  onType: (text: string) => void;
  onSubmit: () => void;
  onContinueWith: (provider: Provider) => void;
  onBack: () => void;
  onClose: () => void;
};

// The sign-in sheet on Profile. No mockup has it; it is built from the other sheets, buttons and tokens.
// It is one sheet for every step, so the words change in place instead of one sheet closing and another opening.
export function SignInSheet({ view, onType, onSubmit, onContinueWith, onBack, onClose }: SignInSheetProps) {
  const theme = useTheme();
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
      {view.providers.length > 0 ? (
        <View style={styles.providers}>
          {view.providers.map((provider) => (
            <ProviderButton key={provider} provider={provider} onPress={() => onContinueWith(provider)} />
          ))}
          {view.providerError ? (
            <View accessibilityRole="alert" accessibilityLiveRegion="polite">
              <Body size="sm" style={{ color: theme.primary }}>
                {view.providerError}
              </Body>
            </View>
          ) : null}
        </View>
      ) : null}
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
  providers: { gap: space[3] },
  back: { alignItems: "center" },
});
