import { space } from "@app/ui";
import { Heading, useTheme } from "@app/ui/native";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** A themed page with just a title, for screens that are not built yet. */
export function PlaceholderScreen({ title }: { title: string }) {
  const theme = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={{ padding: space[4] }}>
        <Heading>{title}</Heading>
      </View>
    </SafeAreaView>
  );
}
