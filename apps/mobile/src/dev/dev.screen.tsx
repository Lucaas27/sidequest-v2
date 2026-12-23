import type { LatLng } from "@app/shared";
import { approxChosen, approxListings, devStates, groupListings, groupSpot, listingsForState } from "@app/shared/dev";
import { useTheme } from "@app/ui/native";
import { useRouter } from "expo-router";
import * as Updates from "expo-updates";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useListings } from "../store/listings";
import { Pieces } from "./pieces";
import { getLatestUpdate, runningLines } from "./running-update";
import { type ScreenPreview, setScreenPreview } from "./screen-preview";

const formatDate = (date: Date) =>
  date.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Which update the phone is running, and a button that gets the newest one and restarts on it.
function Running({ color }: { color: string }) {
  const [status, setStatus] = useState<string | null>(null);
  const lines = runningLines(
    {
      enabled: Updates.isEnabled,
      isEmbeddedLaunch: Updates.isEmbeddedLaunch,
      updateId: Updates.updateId,
      createdAt: Updates.createdAt,
      channel: Updates.channel,
      runtimeVersion: Updates.runtimeVersion,
    },
    formatDate,
  );
  return (
    <View style={styles.running}>
      {lines.map((line) => (
        <Text key={line} style={{ color, paddingVertical: 2 }}>
          {line}
        </Text>
      ))}
      {Updates.isEnabled ? (
        <Pressable
          accessibilityRole="button"
          onPress={async () => {
            setStatus("Checking…");
            setStatus(await getLatestUpdate(Updates));
          }}
        >
          <Text style={{ color, paddingVertical: 12, fontWeight: "600" }}>Get latest update</Text>
        </Pressable>
      ) : null}
      {status ? <Text style={{ color }}>{status}</Text> : null}
    </View>
  );
}

// Details states from design/details-*.html, and the locked page once today's free picks are used up. "Full" is the lantern walk, "Empty" an id that no longer exists.
const detailsStates = [
  { label: "full", id: "lds-ghosts-lantern-walk", state: undefined },
  { label: "empty", id: "dev-gone-listing", state: undefined },
  { label: "loading", id: "lds-ghosts-lantern-walk", state: "loading" },
  { label: "error", id: "lds-ghosts-lantern-walk", state: "error" },
  { label: "locked", id: "lds-ghosts-lantern-walk", state: "locked" },
] as const;

// Quiz states from design/quiz-*.html, all at question 2 as drawn.
const quizStates = [
  { label: "full", state: undefined },
  { label: "empty", state: "empty" },
  { label: "loading", state: "loading" },
  { label: "error", state: "error" },
] as const;

// Saved states from design/saved*.html. "Full" shows the mockup's five saved listings, whatever is kept.
const savedStates = ["full", "empty", "loading", "error"] as const;

// The sign-in sheet's states on Profile, shown whether or not the server has accounts on.
const signInStates = [
  { label: "email", signIn: "email" },
  { label: "check your email", signIn: "code" },
  { label: "wrong code", signIn: "wrong-code" },
  { label: "no network", signIn: "no-network" },
  { label: "too many emails today", signIn: "too-many-emails" },
  { label: "Apple and Google", signIn: "providers" },
  { label: "Apple did not work", signIn: "provider-failed" },
  { label: "Apple and Google, no email", signIn: "providers-only" },
  { label: "coming soon", signIn: "soon" },
  { label: "link did not work", signIn: "bad-link" },
  { label: "link, no network", signIn: "link-no-network" },
  { label: "signed in", signIn: "signed-in" },
] as const;

// Profile as a signed-in person sees it, and the sheet that asks before deleting the account. Nothing is really deleted.
const accountStates = [
  { label: "signed in", account: "signed-in" },
  { label: "delete account", account: "delete" },
  { label: "deleting", account: "deleting" },
  { label: "delete, no network", account: "delete-no-network" },
  { label: "delete failed", account: "delete-failed" },
] as const;

// The weekly email switch as a signed-in person sees it. Nothing is really changed.
const weeklyEmailStates = ["on", "off", "failed"] as const;

// Every state Explore can be opened in: fake listings (empty, few, many), loading and error.
const explorePreviews: { label: string; preview: ScreenPreview | null }[] = [
  ...devStates.map((state) => ({
    label: state,
    preview: { name: state, kind: "listings", listings: listingsForState(state) } as ScreenPreview,
  })),
  { label: "loading", preview: { name: "loading", kind: "loading" } },
  { label: "error", preview: { name: "error", kind: "error" } },
  { label: "real data", preview: null },
];

// The Map tab opens in the same states (design/map-*.html), and in three only it has: the streets that can’t load,
// the list for several sidequests at one spot, and a chosen sidequest with an approximate place. The last two are made
// for today in the current town.
const mapPreviews = (now: string, town: LatLng): typeof explorePreviews => [
  ...explorePreviews.filter(({ preview }) => preview !== null),
  {
    label: "no map",
    preview: { name: "no map", kind: "listings", listings: listingsForState("many"), noMap: true },
  },
  {
    label: "group",
    preview: { name: "group", kind: "listings", listings: groupListings(now, town), openSpot: groupSpot },
  },
  {
    label: "approx",
    preview: { name: "approx", kind: "listings", listings: approxListings(now, town), selected: approxChosen },
  },
  ...explorePreviews.filter(({ preview }) => preview === null),
];

// Which update is running, then jump-to-state: opens Explore and Map in each state, and Details, the quiz and Saved in each of their states, Saved and Profile with reminders off, Profile signed in, its weekly email switch, the sign-in sheet in each of its states, and the wait after tapping the emailed link. Below it, every shared phone piece.
export function DevScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { now, town } = useListings();
  // Light or dark follows the phone, so every screen's states can be checked in both from here.
  const row = [styles.row, { color: theme.text }];
  return (
    <ScrollView
      testID="dev-screen"
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: 16 }}
    >
      <Text style={[styles.title, { color: theme.text }]}>Developer</Text>
      <Running color={theme.text} />
      {explorePreviews.map(({ label, preview }) => (
        <Pressable
          key={label}
          onPress={() => {
            setScreenPreview(preview);
            router.push("/");
          }}
        >
          <Text style={row}>Explore: {label}</Text>
        </Pressable>
      ))}
      {mapPreviews(now, town ?? { lat: 0, lng: 0 }).map(({ label, preview }) => (
        <Pressable
          key={label}
          onPress={() => {
            // A copy, so choosing the same state again starts it afresh.
            setScreenPreview(preview && { ...preview });
            router.push("/map");
          }}
        >
          <Text style={row}>Map: {label}</Text>
        </Pressable>
      ))}
      {detailsStates.map(({ label, id, state }) => (
        <Pressable
          key={label}
          onPress={() => router.push({ pathname: "/listing/[id]", params: state ? { id, state } : { id } })}
        >
          <Text style={row}>Details: {label}</Text>
        </Pressable>
      ))}
      {quizStates.map(({ label, state }) => (
        <Pressable
          key={label}
          onPress={() => router.push({ pathname: "/quiz", params: state ? { step: "1", state } : { step: "1" } })}
        >
          <Text style={row}>Quiz: {label}</Text>
        </Pressable>
      ))}
      {savedStates.map((state) => (
        <Pressable key={state} onPress={() => router.push({ pathname: "/saved", params: { state } })}>
          <Text style={row}>Saved: {state}</Text>
        </Pressable>
      ))}
      {/* The note shown when the phone refuses notifications, whatever this phone allows. */}
      <Pressable onPress={() => router.push({ pathname: "/saved", params: { reminders: "off" } })}>
        <Text style={row}>Saved: reminders off</Text>
      </Pressable>
      <Pressable onPress={() => router.push({ pathname: "/profile", params: { reminders: "off" } })}>
        <Text style={row}>Profile: reminders off</Text>
      </Pressable>
      {accountStates.map(({ label, account }) => (
        <Pressable key={label} onPress={() => router.push({ pathname: "/profile", params: { account } })}>
          <Text style={row}>Profile: {label}</Text>
        </Pressable>
      ))}
      {weeklyEmailStates.map((weeklyEmail) => (
        <Pressable
          key={weeklyEmail}
          onPress={() => router.push({ pathname: "/profile", params: { account: "signed-in", weeklyEmail } })}
        >
          <Text style={row}>Profile weekly email: {weeklyEmail}</Text>
        </Pressable>
      ))}
      {signInStates.map(({ label, signIn }) => (
        <Pressable key={label} onPress={() => router.push({ pathname: "/profile", params: { signIn } })}>
          <Text style={row}>Profile sign-in: {label}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => router.push({ pathname: "/sign-in", params: { state: "loading" } })}>
        <Text style={row}>Sign-in link: signing in</Text>
      </Pressable>
      <Pieces />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "700", paddingHorizontal: 16 },
  row: { paddingVertical: 12, paddingHorizontal: 16 },
  running: { paddingVertical: 8, paddingHorizontal: 16 },
});
