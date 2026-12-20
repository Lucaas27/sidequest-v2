import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { brandColors, fontSize, space } from "../tokens.ts";
import { headingFont, useTheme } from "./theme.tsx";

/** The Loop mark, drawn from design/website.html. Its colours stay the same in dark mode. */
export function LoopMark({ size = 36 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" accessibilityLabel="Sidequest Loop mark" role="img">
      <Rect width={32} height={32} rx={8} fill={brandColors.cobalt} />
      <Circle cx={23} cy={9.5} r={4} fill={brandColors.sun} />
      <Path
        d="M7 25c5 0 3-7 9-7s4-6 9-5"
        stroke={brandColors.route}
        strokeWidth={2.4}
        fill="none"
        strokeLinecap="round"
      />
      <Circle cx={7} cy={25} r={2} fill={brandColors.route} />
    </Svg>
  );
}

/** The Loop mark next to the "Sidequest" wordmark in the heading serif. */
export function Logo({ size = 36, wordmark = true }: { size?: number; wordmark?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <LoopMark size={size} />
      {wordmark ? <Text style={[styles.wordmark, { color: theme.text }]}>Sidequest</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space[3] },
  wordmark: { fontFamily: headingFont, fontWeight: "600", fontSize: fontSize.xl, letterSpacing: -0.24 },
});
