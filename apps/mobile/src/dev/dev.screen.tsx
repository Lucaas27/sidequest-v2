import { devStates, listingsForState } from "@app/shared/dev";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { Pieces } from "./pieces";
import { type ScreenPreview, setScreenPreview } from "./screen-preview";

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

// Jump-to-state: opens Explore in each state. Below it, every shared phone piece.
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
      <Pieces />
    </ScrollView>
  );
}
