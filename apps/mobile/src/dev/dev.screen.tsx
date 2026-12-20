import { devStates } from "@app/shared/dev";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";
import { Pieces } from "./pieces";

// Jump-to-state: opens Explore with fake data for each state. Below it, every shared phone piece.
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
      <Pieces />
    </ScrollView>
  );
}
