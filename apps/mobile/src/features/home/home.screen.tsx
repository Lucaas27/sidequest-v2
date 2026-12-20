import { colors, fontSize, radius, space } from "@app/ui";
import { FlatList, StyleSheet, Text, View } from "react-native";
import { useHome } from "./use-home";

export function HomeScreen() {
  const { rows, countLabel } = useHome();
  return (
    <View style={styles.screen}>
      <Text style={styles.count}>{countLabel}</Text>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.id}
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.title}>{item.title}</Text>
            {item.note ? <Text style={styles.note}>{item.note}</Text> : null}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: space[4], backgroundColor: colors.background },
  count: { color: colors.text, marginBottom: space[2] },
  row: { backgroundColor: colors.card, borderRadius: radius.card, padding: space[4], marginBottom: space[2] },
  title: { color: colors.text, fontSize: fontSize.md, fontWeight: "600" },
  note: { color: colors.text, opacity: 0.7, marginTop: space[1] },
});
