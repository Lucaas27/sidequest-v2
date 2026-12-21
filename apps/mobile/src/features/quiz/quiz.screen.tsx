import type { QuizIcon, QuizOption } from "@app/shared";
import { borderWidth, fontSize, radius, space } from "@app/ui";
import { Body, bodyFont, Chip, Heading, Icon, PrimaryButton, SecondaryButton, useTheme } from "@app/ui/native";
import { useLocalSearchParams } from "expo-router";
import {
  Banknote,
  Check,
  Clock,
  Coins,
  Compass,
  Gift,
  Infinity as InfinityIcon,
  type LucideIcon,
  Moon,
  RotateCw,
  Sparkles,
  Sun,
  Sunset,
  Tag,
  User,
  Wallet,
  WifiOff,
  X,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { devEnabled } from "../../dev/dev-enabled";
import { type QuizActions, type QuizDevState, type QuizView, useQuiz } from "./use-quiz";

const icons: Record<QuizIcon, LucideIcon> = {
  clock: Clock,
  sunset: Sunset,
  sun: Sun,
  infinity: InfinityIcon,
  moon: Moon,
  sparkles: Sparkles,
  tag: Tag,
  user: User,
  compass: Compass,
  gift: Gift,
  coins: Coins,
  wallet: Wallet,
  banknote: Banknote,
};

const devStates: readonly string[] = ["empty", "loading", "error"];

// The mood quiz sheet, built to design/quiz.html and its empty, loading and error versions. Questions 1 and 3
// use the layout drawn for question 2. The words and taps come from useQuiz.
export function QuizScreen() {
  const params = useLocalSearchParams<{ state?: string; step?: string }>();
  const devState =
    params.state && devStates.includes(params.state) && devEnabled() ? (params.state as QuizDevState) : null;
  const { view, actions } = useQuiz(devState, devEnabled() ? Number(params.step ?? 0) : 0);
  const theme = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={[styles.page, view.status === "question" ? styles.footerRoom : null]}>
        <Top view={view} actions={actions} />
        {view.status === "question" ? (
          <Question view={view} actions={actions} />
        ) : view.status === "loading" ? (
          <Loading />
        ) : view.status === "error" ? (
          <Message
            icon={WifiOff}
            title="We couldn’t count your matches"
            text="Check your connection and try again. Your answers are kept."
          >
            <PrimaryButton label="Try again" icon={RotateCw} block onPress={actions.retry} />
          </Message>
        ) : (
          <Message icon={Sparkles} title={view.noMatches.title} text={view.noMatches.body}>
            <PrimaryButton label="Change my answers" block onPress={actions.changeAnswers} />
            <SecondaryButton label={view.noMatches.seeAll} onPress={actions.seeEverything} />
          </Message>
        )}
      </ScrollView>
      {view.status === "question" ? <Footer view={view} actions={actions} /> : null}
    </SafeAreaView>
  );
}

function Top({ view, actions }: { view: QuizView; actions: QuizActions }) {
  const theme = useTheme();
  return (
    <>
      <View style={styles.top}>
        <Pressable
          onPress={actions.close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={[styles.round, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <Icon icon={X} />
        </Pressable>
        <Text style={[styles.progress, { color: theme.textSecondary }]}>{view.progress}</Text>
        <View style={styles.round} />
      </View>
      <View style={styles.bar} accessible={false} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: view.steps }, (_, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: the bar has a fixed number of parts
            key={i}
            style={[styles.barPart, { backgroundColor: i <= view.step ? theme.primary : theme.line }]}
          />
        ))}
      </View>
    </>
  );
}

function Question({ view, actions }: { view: QuizView; actions: QuizActions }) {
  const rows: QuizOption[][] = [];
  view.question.options.forEach((o, i) => {
    if (i % 2 === 0) rows.push([o]);
    else rows[rows.length - 1]?.push(o);
  });
  return (
    <>
      <Heading>{view.question.title}</Heading>
      <Body size="sm" tone="secondary" style={styles.hint}>
        {view.question.hint}
      </Body>
      <View style={view.picked.length > 0 ? styles.picked : styles.noPicked}>
        {view.picked.map((p) => (
          <Chip
            key={`${p.step}-${p.label}`}
            label={p.label}
            icon={Check}
            selected
            accessibilityLabel={`Change ${p.label}`}
            onPress={() => actions.goTo(p.step)}
          />
        ))}
      </View>
      <View style={styles.options}>
        {rows.map((row) => (
          <View key={row[0]?.value} style={styles.row}>
            {row.map((o) => (
              <OptionCard
                key={o.value}
                option={o}
                selected={view.selected.includes(o.value)}
                onPress={() => actions.choose(o.value)}
              />
            ))}
            {row.length === 1 ? <View style={styles.cell} /> : null}
          </View>
        ))}
      </View>
      <Matches view={view} />
    </>
  );
}

function OptionCard({ option, selected, onPress }: { option: QuizOption; selected: boolean; onPress: () => void }) {
  const theme = useTheme();
  const quiet = selected ? theme.onChipOn : theme.textSecondary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${option.title}, ${option.subline}`}
      accessibilityState={{ selected }}
      style={[
        styles.cell,
        styles.option,
        selected
          ? { backgroundColor: theme.chipOn, borderColor: theme.chipOn }
          : { backgroundColor: theme.card, borderColor: theme.line },
      ]}
    >
      <Icon icon={icons[option.icon]} size={28} color={selected ? theme.onChipOn : theme.secondary} />
      <Text style={[styles.optionTitle, { color: selected ? theme.onChipOn : theme.text }]}>{option.title}</Text>
      <Text style={[styles.optionSub, { color: quiet }]}>{option.subline}</Text>
    </Pressable>
  );
}

function Matches({ view }: { view: QuizView }) {
  const theme = useTheme();
  return (
    <View testID="quiz-matches" style={[styles.matches, { backgroundColor: theme.quiet }]}>
      {view.thumbs.length > 0 ? (
        <View style={styles.thumbs}>
          {view.thumbs.map((photo, i) => (
            <Thumb key={photo} photo={photo} first={i === 0} />
          ))}
        </View>
      ) : null}
      <Text accessibilityLiveRegion="polite" style={[styles.matchText, { color: theme.text }]}>
        <Text style={styles.strong}>{view.matches.count}</Text>
        <Text> </Text>
        <Text style={[styles.matchRest, { color: theme.textSecondary }]}>{view.matches.rest}</Text>
      </Text>
    </View>
  );
}

function Thumb({ photo, first }: { photo: string; first: boolean }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <View
      style={[
        styles.thumb,
        { borderColor: theme.quiet, backgroundColor: theme.skeleton },
        first ? null : styles.overlap,
      ]}
    >
      {!failed ? (
        <Image
          source={{ uri: photo }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setFailed(true)}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

function Footer({ view, actions }: { view: QuizView; actions: QuizActions }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        styles.footer,
        { backgroundColor: theme.background, borderColor: theme.line, paddingBottom: space[5] + insets.bottom },
      ]}
    >
      {view.canGoBack ? <SecondaryButton label="Back" block={false} onPress={actions.back} /> : null}
      <View style={styles.grow}>
        <PrimaryButton label={view.isLast ? "Show matches" : "Next"} block onPress={actions.next} />
      </View>
    </View>
  );
}

function Loading() {
  const theme = useTheme();
  const sk = { backgroundColor: theme.skeleton };
  return (
    <>
      <View accessible={false} importantForAccessibility="no-hide-descendants" style={styles.loading}>
        <View style={[styles.skHeading, sk]} />
        <View style={styles.options}>
          {[0, 1, 2].map((row) => (
            <View key={row} style={styles.row}>
              <View style={[styles.cell, styles.skOption, sk]} />
              <View style={[styles.cell, styles.skOption, sk]} />
            </View>
          ))}
        </View>
      </View>
      <Body size="sm" tone="secondary" style={styles.loadingText}>
        Finding your matches…
      </Body>
    </>
  );
}

function Message({
  icon,
  title,
  text,
  children,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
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
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space[4], paddingBottom: space[6] },
  // Room for the fixed Back and Next bar.
  footerRoom: { paddingBottom: 140 },
  top: { flexDirection: "row", alignItems: "center", gap: space[3], paddingVertical: space[2] },
  round: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  progress: { flex: 1, textAlign: "center", fontFamily: bodyFont, fontSize: fontSize.sm, fontWeight: "600" },
  bar: { flexDirection: "row", gap: space[1], marginTop: space[2], marginBottom: space[5] },
  barPart: { flex: 1, height: 4, borderRadius: radius.pill },
  hint: { marginTop: space[2] },
  picked: { flexDirection: "row", flexWrap: "wrap", gap: space[2], marginTop: space[4], marginBottom: space[5] },
  noPicked: { height: space[5] },
  options: { gap: space[3] },
  row: { flexDirection: "row", gap: space[3] },
  cell: { flex: 1 },
  option: {
    gap: space[2],
    minHeight: 112,
    padding: space[4],
    borderRadius: radius.card,
    borderWidth,
  },
  optionTitle: { fontFamily: bodyFont, fontSize: fontSize.md, fontWeight: "700" },
  optionSub: { fontFamily: bodyFont, fontSize: fontSize.sm, lineHeight: Math.round(fontSize.sm * 1.35) },
  matches: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    marginTop: space[5],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderRadius: radius.card,
  },
  thumbs: { flexDirection: "row" },
  thumb: { width: 40, height: 40, borderRadius: radius.thumb, borderWidth: 2, overflow: "hidden" },
  overlap: { marginLeft: -space[3] },
  matchText: { flexShrink: 1, fontFamily: bodyFont, fontSize: fontSize.md },
  strong: { fontWeight: "700" },
  matchRest: { fontSize: fontSize.sm },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    gap: space[3],
    paddingTop: space[3],
    paddingHorizontal: space[4],
    borderTopWidth: borderWidth,
  },
  grow: { flex: 1 },
  loading: { gap: space[3] },
  skHeading: { height: 36, width: "70%", borderRadius: radius.thumb },
  skOption: { height: 112, borderRadius: radius.card },
  loadingText: { marginTop: space[4] },
  empty: { alignItems: "center", gap: space[4], paddingVertical: space[7], paddingHorizontal: space[4] },
  art: { width: 96, height: 96, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  emptyText: { maxWidth: 320 },
  actions: { alignSelf: "stretch", gap: space[2], maxWidth: 360, width: "100%", marginHorizontal: "auto" },
});
