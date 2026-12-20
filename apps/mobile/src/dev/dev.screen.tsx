import { devStates } from "@app/shared/dev";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { Pieces } from "./pieces";

// Details states from design/details-*.html. "Full" is the lantern walk, "Empty" an id that no longer exists.
const detailsStates = [
  { label: "full", id: "lds-ghosts-lantern-walk", state: undefined },
  { label: "empty", id: "dev-gone-listing", state: undefined },
  { label: "loading", id: "lds-ghosts-lantern-walk", state: "loading" },
  { label: "error", id: "lds-ghosts-lantern-walk", state: "error" },
] as const;

// Jump-to-state: opens Explore with fake data for each state, and Details in each of its states. Below it, every shared phone piece.
export function DevScreen() {
  const router = useRouter();
  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 16 }}>
      <Text style={{ fontSize: 20, fontWeight: "700", paddingHorizontal: 16 }}>Developer</Text>
      {devStates.map((state) => (
        <Pressable key={state} onPress={() => router.push({ pathname: "/", params: { state } })}>
          <Text style={{ paddingVertical: 12, paddingHorizontal: 16 }}>Explore: {state}</Text>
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
      <Pieces />
    </ScrollView>
  );
}
