import { useScheme, useTheme } from "@app/ui/native";
import Constants from "expo-constants";
import { ErrorBoundary as DefaultErrorBoundary, type ErrorBoundaryProps, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Updates from "expo-updates";
import { useEffect } from "react";
import { installErrorReporting, reportError } from "../src/errors/report";
import { AccountProvider } from "../src/store/account";
import { AccountSync } from "../src/store/account-sync";
import { ListingsProvider } from "../src/store/listings";
import { LocationProvider } from "../src/store/location";
import { PhoneStateProvider } from "../src/store/phone-state";
import { RemindersProvider } from "../src/store/reminders";

// The workflows set this when they publish an update. It is absent in development and in a store build
// that has not had an update yet, and then nothing is reported.
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
const version = Constants.expoConfig?.version ?? "unknown";

if (apiUrl) installErrorReporting({ apiUrl, version, updateId: Updates.updateId });

// Expo Router shows this for an error in any screen. It reports once per error, then shows the default fallback.
export function ErrorBoundary(props: ErrorBoundaryProps) {
  useEffect(() => {
    if (apiUrl) void reportError(props.error, { apiUrl, fatal: false, version, updateId: Updates.updateId });
  }, [props.error]);
  return <DefaultErrorBoundary {...props} />;
}

// The person's kept choices, whether they are signed in, the phone's location, the listings and the reminders wrap every screen. The tabs sit inside this stack; Details opens on top of them and the quiz slides up as a sheet.
export default function RootLayout() {
  const scheme = useScheme();
  const theme = useTheme();
  return (
    <PhoneStateProvider>
      <AccountProvider>
        <LocationProvider>
          <ListingsProvider>
            <AccountSync />
            <RemindersProvider>
              <StatusBar style={scheme === "dark" ? "light" : "dark"} />
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.background } }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="listing/[id]" />
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="quiz" options={{ presentation: "formSheet" }} />
              </Stack>
            </RemindersProvider>
          </ListingsProvider>
        </LocationProvider>
      </AccountProvider>
    </PhoneStateProvider>
  );
}
