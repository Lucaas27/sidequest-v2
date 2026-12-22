import { space } from "@app/ui";
import { Body, useTheme } from "@app/ui/native";
import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { devEnabled } from "../../dev/dev-enabled";
import { useSignInLink } from "./use-sign-in-link";

// The short wait after tapping the emailed link, before Profile opens. No mockup has it; it uses the shared text and tokens.
export function SignInLinkScreen() {
  const params = useLocalSearchParams<{ email?: string; code?: string; state?: string }>();
  useSignInLink(params, params.state === "loading" && devEnabled());
  const theme = useTheme();
  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <ActivityIndicator color={theme.primary} />
      <Body tone="secondary">Signing you in…</Body>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", justifyContent: "center", gap: space[3] },
});
