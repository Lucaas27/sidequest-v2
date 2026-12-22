import type { FilterKey } from "@app/shared";
import { borderWidth, radius, space } from "@app/ui";
import {
  Body,
  Chip,
  CompactCard,
  FilterSheet,
  Heading,
  Icon,
  ListingCard,
  LoopMark,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  TownSheet,
  useTheme,
} from "@app/ui/native";
import {
  ChevronDown,
  ChevronRight,
  type LucideIcon,
  Map as MapIcon,
  MapPin,
  Repeat,
  RotateCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { ExploreCard } from "./explore.logic";
import { type ExploreActions, type ExploreView, useExplore } from "./use-explore";

// Explore, built to design/explore.html (and its empty, loading and error versions). It only shows things;
// the words, lists and taps come from useExplore.
export function ExploreScreen() {
  const { view, actions } = useExplore();
  const theme = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.page}>
        {view.preview ? (
          <View style={[styles.preview, { backgroundColor: theme.quiet }]}>
            <Body size="xs" tone="secondary">{`Developer preview: ${view.preview}`}</Body>
          </View>
        ) : null}
        <Top view={view} actions={actions} />
        <View style={styles.hello}>
          <Heading>{view.heading}</Heading>
          <Body size="sm" tone="secondary">
            {view.dateLine}
          </Body>
        </View>
        <Filters view={view} actions={actions} />
        <ExploreBody view={view} actions={actions} />
      </ScrollView>
      <View style={styles.fabWrap} pointerEvents="box-none">
        <PrimaryButton label="Help me choose" icon={Sparkles} onPress={actions.openQuiz} />
      </View>
      <TownSheet
        visible={view.townSheet.open}
        towns={view.townSheet.towns}
        useLocation={view.townSheet.useLocation}
        note={view.townSheet.note}
        onPick={actions.pickTown}
        onToggleLocation={actions.setUseLocation}
        onClose={actions.closeSheet}
      />
      <FilterSheet
        visible={view.filterSheet.open}
        title={view.filterSheet.title}
        groups={view.filterSheet.groups}
        doneLabel={view.filterSheet.doneLabel}
        onChoose={(key, value) => actions.chooseFilter(key as FilterKey, value)}
        onClose={actions.closeSheet}
        {...(view.filterSheet.all ? { onClear: actions.clearFilters, canClear: view.filterSheet.canClear } : {})}
      />
    </SafeAreaView>
  );
}

type Props = { view: ExploreView; actions: ExploreActions };

function Top({ view, actions }: Props) {
  const theme = useTheme();
  return (
    <View style={styles.top}>
      <View style={styles.row}>
        <LoopMark size={36} />
        <Pressable
          onPress={actions.openTowns}
          accessibilityRole="button"
          accessibilityLabel={`Change town, now ${view.town}`}
          style={[styles.town, { backgroundColor: theme.quiet }]}
        >
          <Icon icon={MapPin} color={theme.primary} />
          <Body style={styles.bold}>{view.town}</Body>
          <Icon icon={ChevronDown} color={theme.primary} />
        </Pressable>
      </View>
      <Pressable
        onPress={actions.openMap}
        accessibilityRole="button"
        accessibilityLabel="Show on map"
        style={[styles.iconButton, { backgroundColor: theme.card, borderColor: theme.line }]}
      >
        <Icon icon={MapIcon} />
      </Pressable>
    </View>
  );
}

function Scroller({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={label}
      style={styles.bleed}
      contentContainerStyle={styles.scroller}
    >
      {children}
    </ScrollView>
  );
}

const pillKeys: FilterKey[] = ["time", "budget", "mood", "distance"];

function Filters({ view, actions }: Props) {
  return (
    <View style={styles.filters}>
      <Scroller label="Day">
        {view.chips.map((c) => (
          <Chip
            key={c.chip}
            label={c.label}
            selected={c.selected}
            icon={c.chip === "everyWeek" ? Repeat : undefined}
            onPress={() => actions.pickDay(c.chip)}
          />
        ))}
      </Scroller>
      <Scroller label="Filters">
        <Chip label="All filters" icon={SlidersHorizontal} onPress={() => actions.openFilters(null)} />
        {pillKeys.map((key) => (
          <Chip
            key={key}
            label={view.pills[key].text}
            selected={view.pills[key].on}
            trailingIcon={ChevronDown}
            onPress={() => actions.openFilters(key)}
          />
        ))}
        {view.filtersOn && <Chip label="Clear all" icon={X} onPress={actions.clearFilters} />}
      </Scroller>
    </View>
  );
}

// Below the filters: the list, or the loading, empty or error version.
function ExploreBody({ view, actions }: Props) {
  if (view.status === "loading") return <Loading town={view.town} />;
  if (view.status === "error") {
    return (
      <Message
        icon={WifiOff}
        title="We couldn’t load what’s on"
        body="Check your connection and try again. Sidequests you’ve saved still open without a signal."
      >
        <PrimaryButton label="Try again" icon={RotateCw} block onPress={actions.retry} />
        <SecondaryButton label="Open saved" onPress={actions.openSaved} />
      </Message>
    );
  }
  if (view.status === "empty") {
    return (
      <Message icon={Search} title={view.empty.title} body={view.empty.body}>
        {view.empty.offerWeekend ? (
          <PrimaryButton label="Show this weekend" block onPress={actions.showWeekend} />
        ) : null}
        <SecondaryButton label="Clear filters" onPress={actions.clearFilters} />
      </Message>
    );
  }
  return <Lists view={view} actions={actions} />;
}

function Lists({ view, actions }: Props) {
  const theme = useTheme();
  const cardProps = (c: ExploreCard) => ({
    ...c,
    onPress: () => actions.openListing(c.id),
    onToggleSave: () => actions.toggleSave(c.id),
  });
  return (
    <>
      {view.freePicks ? (
        <View style={[styles.limit, { backgroundColor: theme.quiet }]}>
          <Body size="sm" tone="secondary" style={styles.limitText}>
            <Body size="sm" style={styles.bold}>
              {view.freePicks.lead}
            </Body>{" "}
            {view.freePicks.rest}
          </Body>
          <TextButton label="Join free" onPress={actions.joinFree} />
        </View>
      ) : null}

      {view.newThisWeek.length > 0 ? (
        <View style={styles.section} testID="explore-new">
          <View style={styles.sectionHead}>
            <Heading level={2}>New this week</Heading>
            {view.hasMoreNew ? <TextButton label="See all" onPress={actions.seeAllNew} /> : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.cardRow}
          >
            {view.newThisWeek.map((c) => (
              <CompactCard key={c.id} {...cardProps(c)} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={styles.section} testID="explore-results">
        <View style={styles.sectionHead}>
          <Heading level={2}>{view.resultsTitle}</Heading>
          <Body size="sm" tone="secondary">
            Sorted by start time
          </Body>
        </View>
        <View style={styles.grid}>
          {view.results.map((c) => (
            <ListingCard key={c.id} {...cardProps(c)} />
          ))}
        </View>
      </View>

      {view.datesNotConfirmed.length > 0 ? (
        <View style={styles.section} testID="explore-dates-not-confirmed">
          <Heading level={2}>Dates not confirmed</Heading>
          <Body size="sm" tone="secondary">
            These are coming up, but the organiser hasn’t set a date yet. We list them here instead of guessing.
          </Body>
          <View style={[styles.tbc, { backgroundColor: theme.quiet }]}>
            {view.datesNotConfirmed.map((row, i) => (
              <Pressable
                key={row.id}
                onPress={() => actions.openListing(row.id)}
                accessibilityRole="button"
                style={[
                  styles.tbcRow,
                  i < view.datesNotConfirmed.length - 1
                    ? { borderBottomColor: theme.line, borderBottomWidth: borderWidth }
                    : null,
                ]}
              >
                <View style={styles.tbcText}>
                  <Body style={styles.semibold}>{row.title}</Body>
                  <Body size="sm" tone="secondary">
                    {row.detail}
                  </Body>
                </View>
                <Icon icon={ChevronRight} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </>
  );
}

function Loading({ town }: { town: string }) {
  const theme = useTheme();
  const sk = { backgroundColor: theme.skeleton };
  return (
    <View style={styles.section}>
      <View accessibilityLiveRegion="polite">
        <Body size="sm" tone="secondary">{`Finding sidequests near ${town}…`}</Body>
      </View>
      <View style={styles.grid}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            testID="explore-skeleton"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[styles.skeletonCard, { backgroundColor: theme.card, borderColor: theme.line }]}
          >
            <View style={[styles.skeletonPhoto, sk]} />
            <View style={styles.skeletonBody}>
              <View style={[styles.skeletonLine, sk, { height: 24, width: "80%" }]} />
              <View style={[styles.skeletonLine, sk, { height: 16, width: "55%" }]} />
            </View>
          </View>
        ))}
      </View>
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
  page: { paddingHorizontal: space[4], paddingBottom: 168 },
  preview: { marginHorizontal: -space[4], paddingHorizontal: space[4], paddingVertical: space[2] },
  top: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[3],
    paddingVertical: space[2],
  },
  row: { flexDirection: "row", alignItems: "center", gap: space[3] },
  town: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    minHeight: 44,
    paddingLeft: space[3],
    paddingRight: space[4],
    borderRadius: radius.pill,
  },
  bold: { fontWeight: "700" },
  semibold: { fontWeight: "600" },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  hello: { paddingTop: space[2], paddingBottom: space[4], gap: space[1] },
  filters: { gap: space[2] },
  bleed: { marginHorizontal: -space[4], flexGrow: 0 },
  scroller: { paddingHorizontal: space[4], gap: space[2] },
  limit: {
    marginTop: space[4],
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space[3],
    borderRadius: radius.card,
    paddingVertical: space[3],
    paddingHorizontal: space[4],
  },
  limitText: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
  section: { marginTop: space[6], gap: space[3] },
  sectionHead: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "center",
    gap: space[3],
  },
  cardRow: { paddingHorizontal: space[4], gap: space[3], alignItems: "flex-start" },
  grid: { gap: space[4] },
  tbc: { borderRadius: radius.card, paddingVertical: space[1], paddingHorizontal: space[4] },
  tbcRow: { flexDirection: "row", alignItems: "center", gap: space[3], minHeight: 64, paddingVertical: space[3] },
  tbcText: { flex: 1, gap: 2 },
  skeletonCard: { borderRadius: radius.card, borderWidth, overflow: "hidden" },
  skeletonPhoto: { aspectRatio: 16 / 10 },
  skeletonBody: { padding: space[4], gap: space[2] },
  skeletonLine: { borderRadius: radius.thumb },
  message: { alignItems: "center", gap: space[4], paddingVertical: space[7], paddingHorizontal: space[4] },
  art: { width: 96, height: 96, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  center: { textAlign: "center" },
  narrow: { maxWidth: 320 },
  actions: { alignSelf: "stretch", gap: space[2] },
  // A row centres the button even though the button itself sits at the start of its line.
  fabWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: space[4],
    flexDirection: "row",
    justifyContent: "center",
  },
});
