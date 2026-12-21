import { devStates, listingsForState } from "@app/shared/dev";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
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
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: "700", paddingHorizontal: 16 }}>Developer</Text>
      {explorePreviews.map(({ label, preview }) => (
        <Pressable
          key={label}
          onPress={() => {
            setScreenPreview(preview);
            router.push("/");
          }}
        >
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Explore: {label}</Text>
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
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Map: {label}</Text>
        </Pressable>
      ))}
      {detailsStates.map(({ label, id, state }) => (
        <Pressable
          key={label}
          onPress={() => router.push({ pathname: "/listing/[id]", params: state ? { id, state } : { id } })}
        >
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Details: {label}</Text>
        </Pressable>
      ))}
      {quizStates.map(({ label, state }) => (
        <Pressable
          key={label}
          onPress={() => router.push({ pathname: "/quiz", params: state ? { step: "1", state } : { step: "1" } })}
        >
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Quiz: {label}</Text>
        </Pressable>
      ))}
      {savedStates.map((state) => (
        <Pressable key={state} onPress={() => router.push({ pathname: "/saved", params: { state } })}>
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Saved: {state}</Text>
        </Pressable>
      ))}
      <Pieces />
    </ScrollView>
  );
}
