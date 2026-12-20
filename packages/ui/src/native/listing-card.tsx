import { Clock, Heart, MapPin } from "lucide-react-native";
import { useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { borderWidth, fontSize, radius, space } from "../tokens.ts";
import { Icon } from "./icon.tsx";
import { type Badge, LabelBadge } from "./label-badge.tsx";
import { bodyFont, headingFont, useTheme } from "./theme.tsx";

export type ListingCardProps = {
  /** An https photo address, or null when the listing has none. */
  photo: string | null;
  title: string;
  /** Display text such as "Today, 19:30" or "Every Tuesday, 20:00". */
  when: string;
  /** Display text such as "£14", "From £11" or "Free". */
  price: string;
  /** Display text such as "1.2 km", shown in the secondary (teal) colour. */
  distance: string;
  labels?: readonly Badge[];
  saved?: boolean;
  /** When given, a round save button sits on the photo. */
  onToggleSave?: () => void;
  onPress?: () => void;
  /** A fixed width, for cards in a sideways row. */
  width?: number;
};

/** A photo-led card: photo with 20 corners, title, time, price, distance and labels. */
export function ListingCard({
  photo,
  title,
  when,
  price,
  distance,
  labels = [],
  saved = false,
  onToggleSave,
  onPress,
  width,
}: ListingCardProps) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  const showPhoto = photo !== null && !failed;
  return (
    // The save button is a sibling laid over the photo, not a child of the card's tap area, so a web build
    // never puts a button inside a button.
    <View
      testID="listing-card"
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.line }, width ? { width } : null]}
    >
      <Pressable testID="listing-card-open" onPress={onPress} accessibilityRole={onPress ? "button" : undefined}>
        <View style={[styles.photo, { backgroundColor: theme.quiet }]}>
          {showPhoto ? (
            <Image
              testID="listing-photo"
              source={{ uri: photo }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              onError={() => setFailed(true)}
              accessible={false}
            />
          ) : (
            <View testID="listing-photo-missing" style={[StyleSheet.absoluteFill, { backgroundColor: theme.quiet }]} />
          )}
        </View>
        <View style={styles.body}>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={width ? 2 : undefined}>
            {title}
          </Text>
          <View style={styles.meta}>
            <View style={styles.metaItem}>
              <Icon icon={Clock} size={16} color={theme.textSecondary} />
              <Text style={[styles.metaText, { color: theme.textSecondary }]}>{when}</Text>
            </View>
            <Text style={[styles.metaText, styles.strong, { color: theme.text }]}>{price}</Text>
            <View style={styles.metaItem}>
              <Icon icon={MapPin} size={16} color={theme.secondary} />
              <Text style={[styles.metaText, styles.strong, { color: theme.secondary }]}>{distance}</Text>
            </View>
          </View>
          {labels.length > 0 ? (
            <View style={styles.labels}>
              {labels.map((label) => (
                <LabelBadge key={label.text} {...label} />
              ))}
            </View>
          ) : null}
        </View>
      </Pressable>
      {onToggleSave ? (
        <Pressable
          onPress={onToggleSave}
          accessibilityRole="button"
          accessibilityLabel={saved ? "Saved" : "Save"}
          accessibilityState={{ selected: saved }}
          style={[styles.save, { backgroundColor: theme.card }]}
        >
          <Icon icon={Heart} color={saved ? theme.primary : theme.text} fill={saved ? theme.primary : "none"} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** The narrower card used in the sideways "New this week" row (232 wide, as in the mockup). */
export function CompactCard(props: Omit<ListingCardProps, "width">) {
  return <ListingCard {...props} width={232} />;
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderWidth, overflow: "hidden" },
  photo: { aspectRatio: 16 / 10, overflow: "hidden" },
  save: {
    position: "absolute",
    top: space[3],
    right: space[3],
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: space[4], gap: space[2] },
  title: { fontFamily: headingFont, fontSize: fontSize.lg, fontWeight: "600", lineHeight: 25 },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: space[3], rowGap: space[1] },
  metaItem: { flexDirection: "row", alignItems: "center", gap: space[1] },
  metaText: { fontFamily: bodyFont, fontSize: fontSize.sm, lineHeight: 21 },
  strong: { fontWeight: "700" },
  labels: { flexDirection: "row", flexWrap: "wrap", gap: space[1] },
});
