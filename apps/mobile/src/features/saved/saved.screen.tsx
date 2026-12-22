import { borderWidth, fontSize, radius, space } from "@app/ui";
import { Body, Heading, headingFont, Icon, PrimaryButton, TextButton, useTheme } from "@app/ui/native";
import { useLocalSearchParams } from "expo-router";
import { Bell, Clock, Heart, type LucideIcon, RotateCw, WifiOff } from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { devEnabled } from "../../dev/dev-enabled";
import { RemindersOffNote } from "../../ui/reminders-off-note";
import type { SavedCard } from "./saved.logic";
import { type Saved, type SavedDevState, useSaved } from "./use-saved";

const devStates: readonly string[] = ["full", "empty", "loading", "error"];

// Saved, built to design/saved.html and its empty, loading and error versions. The words come from useSaved.
export function SavedScreen() {
  const params = useLocalSearchParams<{ state?: string; reminders?: string }>();
  const devState =
    params.state && devStates.includes(params.state) && devEnabled() ? (params.state as SavedDevState) : null;
  const saved = useSaved(devState, params.reminders === "off" && devEnabled());
  const theme = useTheme();
  const sub =
    saved.status === "loading"
      ? "Loading your saved list…"
      : saved.status === "empty"
        ? "Nothing saved yet"
        : saved.status === "error"
          ? saved.view.count
          : saved.view.countLine;
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.head}>
          <Heading>Saved</Heading>
          <Body size="sm" tone="secondary">
            {sub}
          </Body>
          {saved.remindersOff ? (
            <View style={styles.offNote}>
              <RemindersOffNote text={saved.remindersOff} onOpenSettings={saved.openSettings} />
            </View>
          ) : null}
        </View>
        <SavedBody saved={saved} />
      </ScrollView>
    </SafeAreaView>
  );
}

function SavedBody({ saved }: { saved: Saved }) {
  if (saved.status === "loading") return <Loading />;
  if (saved.status === "error") {
    return (
      <Message
        icon={WifiOff}
        title="We couldn’t sync your saved list"
        body="You’re seeing the copy on this phone. We’ll try again when you’re back online."
      >
        <PrimaryButton label="Try again" icon={RotateCw} block onPress={saved.retry} />
      </Message>
    );
  }
  if (saved.status === "empty") {
    return (
      <Message
        icon={Heart}
        title="Keep the good ones here"
        body="Tap the heart on anything you like. We’ll remind you two hours before it starts."
      >
        <PrimaryButton label="See what’s on tonight" block onPress={saved.openExplore} />
      </Message>
    );
  }
  return <Full saved={saved} />;
}

function Full({ saved }: { saved: Saved }) {
  const theme = useTheme();
  const { soon, sections, footer } = saved.view;
  return (
    <>
      {soon ? (
        <View style={[styles.soon, { backgroundColor: theme.quiet }]} testID="saved-soon">
          <View style={styles.soonText}>
            <View style={styles.soonLabel}>
              <Icon icon={Clock} color={theme.primary} />
              <Body size="sm" style={[styles.bold, { color: theme.primary }]}>
                {soon.label}
              </Body>
            </View>
            <Text style={[styles.soonTitle, { color: theme.text }]}>{soon.title}</Text>
            <Body size="sm" tone="secondary">
              {soon.detail}
            </Body>
          </View>
          <PrimaryButton label="View details" block onPress={() => saved.openListing(soon.id)} />
        </View>
      ) : null}
      {sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Heading level={2}>{section.title}</Heading>
          <View style={styles.list}>
            {section.cards.map((card) => (
              <Row key={card.id} card={card} onPress={() => saved.openListing(card.id)} />
            ))}
          </View>
        </View>
      ))}
      <View style={styles.footer}>
        <Body size="sm" tone="secondary">
          {footer}
        </Body>
        <TextButton label="Change" onPress={saved.openProfile} />
      </View>
    </>
  );
}

// One saved listing: a small photo, the title, time, price, distance and when the reminder comes.
function Row({ card, onPress }: { card: SavedCard; onPress: () => void }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <Pressable
      testID="saved-card"
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.item, { backgroundColor: theme.card, borderColor: theme.line }]}
    >
      <View style={[styles.thumb, { backgroundColor: theme.quiet }]}>
        {failed ? null : (
          <Image
            source={{ uri: card.photo }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setFailed(true)}
            accessible={false}
          />
        )}
      </View>
      <View style={styles.itemBody}>
        <Text style={[styles.itemTitle, { color: theme.text }]}>{card.title}</Text>
        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: theme.textSecondary }]}>{card.when}</Text>
          <Text style={[styles.metaText, styles.bold, { color: theme.text }]}>{card.price}</Text>
          <Text style={[styles.metaText, styles.bold, { color: theme.secondary }]}>{card.distance}</Text>
        </View>
        {card.reminder ? (
          <View style={styles.reminder}>
            <Icon icon={Bell} size={16} color={theme.textSecondary} />
            <Text style={[styles.reminderText, { color: theme.textSecondary }]}>{card.reminder}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function Loading() {
  const theme = useTheme();
  const sk = { backgroundColor: theme.skeleton };
  return (
    <View style={styles.list} accessibilityRole="progressbar">
      {[0, 1, 2, 3].map((i) => (
        <View
          key={i}
          testID="saved-skeleton"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.item, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <View style={[styles.thumb, sk]} />
          <View style={styles.itemBody}>
            <View style={[styles.skeletonLine, sk, { height: 20 }]} />
            <View style={[styles.skeletonLine, sk, { height: 16, width: "60%" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Message({
  icon,
  title,
  body,
  children,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.message}>
      <View style={[styles.art, { backgroundColor: theme.quiet }]}>
        <Icon icon={icon} size={40} color={theme.primary} />
      </View>
      <Heading level={2} style={styles.center}>
        {title}
      </Heading>
      <Body tone="secondary" style={[styles.center, styles.narrow]}>
        {body}
      </Body>
      <View style={styles.actions}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space[4], paddingBottom: space[7] },
  head: { paddingTop: space[2], paddingBottom: space[4], gap: space[1] },
  offNote: { marginTop: space[2] },
  bold: { fontWeight: "700" },
  soon: { borderRadius: radius.card, padding: space[4], gap: space[3] },
  soonText: { gap: space[1] },
  soonLabel: { flexDirection: "row", alignItems: "center", gap: space[2] },
  soonTitle: { fontFamily: headingFont, fontSize: fontSize.lg, fontWeight: "600", lineHeight: 25 },
  section: { marginTop: space[6], gap: space[3] },
  list: { gap: space[3] },
  item: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: space[3],
    borderRadius: radius.card,
    borderWidth,
    padding: space[2],
  },
  thumb: { width: 96, minHeight: 96, borderRadius: radius.thumb, overflow: "hidden" },
  itemBody: { flex: 1, justifyContent: "center", gap: space[1], paddingRight: space[2] },
  itemTitle: { fontFamily: headingFont, fontSize: fontSize.md, fontWeight: "600", lineHeight: 20 },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: space[3], rowGap: space[1] },
  metaText: { fontSize: fontSize.sm, lineHeight: 21 },
  reminder: { flexDirection: "row", alignItems: "center", gap: space[1] },
  reminderText: { fontSize: fontSize.xs, fontWeight: "600" },
  footer: { marginTop: space[5], flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space[1] },
  skeletonLine: { borderRadius: radius.thumb },
  message: { alignItems: "center", gap: space[4], paddingVertical: space[7], paddingHorizontal: space[4] },
  art: { width: 96, height: 96, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  narrow: { maxWidth: 320 },
  actions: { alignSelf: "stretch", gap: space[2] },
});
