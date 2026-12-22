import { borderWidth, fontSize, radius, space } from "@app/ui";
import { Body, Heading, headingFont, Icon, LabelBadge, PrimaryButton, SecondaryButton, useTheme } from "@app/ui/native";
import { useLocalSearchParams } from "expo-router";
import {
  Calendar,
  ChevronLeft,
  Cloud,
  ExternalLink,
  Heart,
  Info,
  type LucideIcon,
  MapPin,
  PoundSterling,
  RotateCw,
  WifiOff,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { devEnabled } from "../../dev/dev-enabled";
import type { DetailsView } from "./details.logic";
import { type Details, type DetailsDevState, useDetails } from "./use-details";

const devStates: readonly string[] = ["locked", "empty", "loading", "error"];

// Details for one listing, built to design/details.html and its empty, loading and error states.
// The locked state has no mockup; it uses the same photo, title and button.
export function DetailsScreen() {
  const params = useLocalSearchParams<{ id: string; state?: string; town?: string }>();
  const devState =
    params.state && devStates.includes(params.state) && devEnabled() ? (params.state as DetailsDevState) : null;
  const details = useDetails(String(params.id), params.town, devState);
  const theme = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      {details.status === "full" && details.view ? (
        <Full details={details} view={details.view} />
      ) : details.status === "locked" && details.view ? (
        <Locked details={details} view={details.view} />
      ) : details.status === "loading" ? (
        <Loading />
      ) : details.status === "error" ? (
        <Message
          details={details}
          icon={WifiOff}
          title="We couldn’t load this"
          text="Check your connection and try again."
        >
          <PrimaryButton label="Try again" icon={RotateCw} block onPress={details.retry} />
        </Message>
      ) : (
        <Message
          details={details}
          icon={Calendar}
          title="This one has gone"
          text="The organiser has taken it down. It may have sold out or been cancelled."
        >
          <PrimaryButton label="Find something similar" block onPress={details.findSimilar} />
          <SecondaryButton label="Back to saved" block onPress={details.backToSaved} />
        </Message>
      )}
    </SafeAreaView>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  on = false,
  bordered = false,
  testID,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  on?: boolean;
  bordered?: boolean;
  testID?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={on ? { selected: true } : undefined}
      style={[styles.round, { backgroundColor: theme.card, borderColor: bordered ? theme.line : theme.card }]}
    >
      <Icon icon={icon} color={on ? theme.primary : theme.text} fill={on ? theme.primary : "none"} />
    </Pressable>
  );
}

// The photo with Back on it, and any other round button beside it.
function Hero({ photo, onBack, children }: { photo: string; onBack: () => void; children?: ReactNode }) {
  const theme = useTheme();
  const [photoFailed, setPhotoFailed] = useState(false);
  return (
    <View style={[styles.hero, { backgroundColor: theme.quiet }]}>
      {!photoFailed ? (
        <Image
          source={{ uri: photo }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setPhotoFailed(true)}
          accessible={false}
        />
      ) : null}
      <View style={styles.heroBar}>
        <RoundButton icon={ChevronLeft} label="Back" onPress={onBack} />
        {children}
      </View>
    </View>
  );
}

function Locked({ details, view }: { details: Details; view: DetailsView }) {
  const theme = useTheme();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space[6] }}>
      <Hero photo={view.photo} onBack={details.back} />
      <View style={styles.info}>
        <Heading>{view.title}</Heading>
        <View testID="details-locked" style={[styles.locked, { backgroundColor: theme.quiet }]}>
          <Heading level={2}>{details.locked.title}</Heading>
          <Body tone="secondary">{details.locked.body}</Body>
          <PrimaryButton label="Join free" block onPress={details.joinFree} />
        </View>
      </View>
    </ScrollView>
  );
}

function Full({ details, view }: { details: Details; view: DetailsView }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: space[6] }}>
        <Hero photo={view.photo} onBack={details.back}>
          <RoundButton
            testID="details-save"
            icon={Heart}
            label={details.saved ? "Saved" : "Save"}
            on={details.saved}
            onPress={details.toggleSave}
          />
        </Hero>
        <View style={styles.info}>
          {view.labels.length > 0 ? (
            <View style={styles.labels}>
              {view.labels.map((label) => (
                <LabelBadge key={label.text} {...label} />
              ))}
            </View>
          ) : null}
          <Heading>{view.title}</Heading>
          <Body size="sm" tone="secondary">
            {view.fromLine}
          </Body>
          <View style={[styles.facts, { borderColor: theme.line }]}>
            <Fact icon={Calendar} title={view.dayLine}>
              {view.timeLine}
            </Fact>
            <Fact icon={PoundSterling} title={view.priceLine}>
              {view.ages}
            </Fact>
            <Fact icon={MapPin} title={view.place}>
              <Text style={[styles.strong, { color: theme.secondary }]}>{view.distance}</Text>
              <Text>{` from you${view.walk ? ` · ${view.walk}` : ""}`}</Text>
            </Fact>
          </View>
          {view.weather ? (
            <View testID="details-weather" style={[styles.weather, { backgroundColor: theme.quiet }]}>
              <View style={[styles.weatherIcon, { backgroundColor: theme.card }]}>
                <Icon icon={Cloud} size={24} color={theme.secondary} />
              </View>
              <View style={styles.shrink}>
                <Text style={[styles.temp, { color: theme.text }]}>{view.weather.temp}</Text>
                <Body size="sm" tone="secondary">
                  {view.weather.summary}
                </Body>
              </View>
            </View>
          ) : null}
          <Body>{view.description}</Body>
          <View style={styles.note}>
            <View style={styles.noteIcon}>
              <Icon icon={Info} size={16} color={theme.textSecondary} />
            </View>
            <Body size="sm" tone="secondary" style={styles.shrink}>
              {view.feeNote}
            </Body>
          </View>
        </View>
      </ScrollView>
      <View
        style={[
          styles.bookBar,
          { backgroundColor: theme.card, borderColor: theme.line, paddingBottom: space[5] + insets.bottom },
        ]}
      >
        <View>
          <Text style={[styles.barPrice, { color: theme.text }]}>{view.barPrice}</Text>
          {view.barNote ? (
            <Body size="xs" tone="secondary">
              {view.barNote}
            </Body>
          ) : null}
        </View>
        <View style={styles.grow}>
          <PrimaryButton label={view.bookLabel} icon={ExternalLink} iconPosition="end" block onPress={details.book} />
        </View>
      </View>
    </>
  );
}

function Fact({ icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={[styles.fact, { borderColor: theme.line }]}>
      <View style={styles.factIcon}>
        <Icon icon={icon} color={theme.textSecondary} />
      </View>
      <View style={styles.shrink}>
        <Body style={styles.strong}>{title}</Body>
        {children ? (
          <Body size="sm" tone="secondary">
            {children}
          </Body>
        ) : null}
      </View>
    </View>
  );
}

function Loading() {
  const theme = useTheme();
  const bar = (height: number, width: `${number}%` = "100%", round: number = space[3]) => ({
    height,
    width,
    borderRadius: round,
    backgroundColor: theme.skeleton,
  });
  return (
    <View>
      <View style={[styles.hero, { backgroundColor: theme.skeleton }]} />
      <View style={styles.info}>
        <View style={bar(20, "30%")} />
        <View style={bar(36, "90%")} />
        <View style={bar(36, "60%")} />
        <View style={bar(56)} />
        <View style={bar(56)} />
        <View style={bar(80, "100%", radius.card)} />
      </View>
      <Text accessibilityRole="text" accessibilityLiveRegion="polite" style={styles.hidden}>
        Loading details
      </Text>
    </View>
  );
}

function Message({
  details,
  icon,
  title,
  text,
  children,
}: {
  details: Details;
  icon: LucideIcon;
  title: string;
  text: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <ScrollView>
      <View style={styles.info}>
        <RoundButton icon={ChevronLeft} label="Back" onPress={details.back} bordered />
      </View>
      <View style={styles.empty}>
        <View style={[styles.art, { backgroundColor: theme.quiet }]}>
          <Icon icon={icon} size={40} color={theme.primary} />
        </View>
        <Heading level={2} style={styles.center}>
          {title}
        </Heading>
        <Body tone="secondary" style={[styles.center, styles.emptyText]}>
          {text}
        </Body>
        <View style={styles.actions}>{children}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  hero: { aspectRatio: 4 / 3, overflow: "hidden" },
  heroBar: {
    position: "absolute",
    top: space[3],
    left: space[4],
    right: space[4],
    flexDirection: "row",
    justifyContent: "space-between",
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  info: { paddingTop: space[5], paddingHorizontal: space[4], gap: space[4], alignItems: "stretch" },
  labels: { flexDirection: "row", flexWrap: "wrap", gap: space[1] },
  facts: { borderTopWidth: borderWidth },
  fact: { flexDirection: "row", gap: space[3], paddingVertical: space[3], borderBottomWidth: borderWidth },
  factIcon: { marginTop: 2 },
  strong: { fontWeight: "700" },
  shrink: { flexShrink: 1 },
  grow: { flex: 1 },
  locked: { borderRadius: radius.card, padding: space[4], gap: space[3] },
  weather: { flexDirection: "row", gap: space[4], alignItems: "center", borderRadius: radius.card, padding: space[4] },
  weatherIcon: { width: 48, height: 48, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  temp: { fontFamily: headingFont, fontSize: fontSize.xxl, fontWeight: "600", lineHeight: fontSize.xxl },
  note: { flexDirection: "row", gap: space[2] },
  noteIcon: { marginTop: 3 },
  bookBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[4],
    paddingTop: space[3],
    paddingHorizontal: space[4],
    borderTopWidth: borderWidth,
  },
  barPrice: { fontSize: fontSize.lg, fontWeight: "700", lineHeight: Math.round(fontSize.lg * 1.2) },
  hidden: { position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0 },
  empty: { alignItems: "center", gap: space[4], paddingVertical: space[7], paddingHorizontal: space[4] },
  art: { width: 96, height: 96, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  emptyText: { maxWidth: 320 },
  actions: { alignSelf: "stretch", gap: space[2], maxWidth: 360, width: "100%", marginHorizontal: "auto" },
});
