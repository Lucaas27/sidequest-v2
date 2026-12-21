import { devStates, listingsForState } from "@app/shared/dev";
import { useTheme } from "@app/ui/native";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";
import { Pieces } from "./pieces";
import { type ScreenPreview, setScreenPreview } from "./screen-preview";

// Details states from design/details-*.html. "Full" is the lantern walk, "Empty" an id that no longer exists.
const detailsStates = [
  { label: "full", id: "lds-ghosts-lantern-walk", state: undefined },
  { label: "empty", id: "dev-gone-listing", state: undefined },
  { label: "loading", id: "lds-ghosts-lantern-walk", state: "loading" },
  { label: "error", id: "lds-ghosts-lantern-walk", state: "error" },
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

// The Map tab opens in the same states (design/map-*.html): fake listings, loading and error.
const mapPreviews = explorePreviews;

// Jump-to-state: opens Explore and Map in each state, and Details, the quiz and Saved in each of their states. Below it, every shared phone piece.
export function DevScreen() {
  const router = useRouter();
  const theme = useTheme();
  // Light or dark follows the phone, so every screen's states can be checked in both from here.
  const row = [styles.row, { color: theme.text }];
  return (
    <ScrollView
      testID="dev-screen"
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: 16 }}
    >
      <Text style={[styles.title, { color: theme.text }]}>Developer</Text>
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
      {mapPreviews.map(({ label, preview }) => (
        <Pressable
          key={label}
          onPress={() => {
            setScreenPreview(preview);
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
      <Pieces />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 20, fontWeight: "700", paddingHorizontal: 16 },
  row: { paddingVertical: 12, paddingHorizontal: 16 },
});
