import { borderWidth, fontSize, radius, space } from "@app/ui";
import { Body, Chip, Heading, Icon, LabelBadge, PrimaryButton, TextButton, useTheme } from "@app/ui/native";
import { ChevronDown, LocateFixed, Repeat, RotateCw, Search, SlidersHorizontal } from "lucide-react-native";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Image, PanResponder, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { G, Path, Rect } from "react-native-svg";
import { baseDrawing, baseTiles, type MapCard, type MapCredit, mapCredits } from "./map.logic";
import { type MapActions, type MapPin, type MapScreenView, useMap } from "./use-map";

// The Map tab, built to design/map.html (and its empty, loading and error versions). It only shows things;
// the pins, words and taps come from useMap.
export function MapScreen() {
  const { view, actions } = useMap();
  const theme = useTheme();
  // From the bottom up: the card, the credit, then the buttons, with the same small gap between each.
  const creditBottom = view.covered.bottom + creditGap;
  const buttonsBottom = creditBottom + view.creditHeight + creditGap;
  return (
    <View style={[styles.screen, { backgroundColor: theme.mapLand }]}>
      <MapArea view={view} actions={actions} />
      <SafeAreaView
        edges={["top"]}
        style={styles.top}
        pointerEvents="box-none"
        onLayout={(e) => actions.layout({ top: e.nativeEvent.layout.height })}
      >
        {view.preview ? (
          <View style={[styles.preview, { backgroundColor: theme.quiet }]}>
            <Body size="xs" tone="secondary">{`Developer preview: ${view.preview}`}</Body>
          </View>
        ) : null}
        <Pressable
          onPress={actions.openFilters}
          accessibilityRole="button"
          accessibilityLabel={`${view.area}, change filters`}
          style={[styles.searchbox, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <Icon icon={Search} />
          <Body style={styles.area} numberOfLines={1}>
            {view.area}
          </Body>
          <Icon icon={SlidersHorizontal} />
        </Pressable>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityLabel="Filters"
          style={styles.bleed}
          contentContainerStyle={styles.scroller}
        >
          <Chip
            label={view.day.label}
            selected
            icon={view.day.chip === "everyWeek" ? Repeat : undefined}
            onPress={actions.openList}
          />
          {[view.pills.budget, view.pills.mood, view.pills.distance].map((pill) => (
            <Chip
              key={pill.text}
              label={pill.text}
              selected={pill.on}
              trailingIcon={ChevronDown}
              onPress={actions.openFilters}
            />
          ))}
        </ScrollView>
      </SafeAreaView>
      {view.canSearch ? (
        <View testID="map-search" style={[styles.searchArea, { bottom: buttonsBottom }]} pointerEvents="box-none">
          {view.search === "failed" ? (
            <View
              accessibilityLiveRegion="polite"
              style={[styles.searchFailed, { backgroundColor: theme.card, borderColor: theme.line }]}
            >
              <Body size="sm">Couldn’t search this area. Check your connection and try again.</Body>
            </View>
          ) : null}
          <View style={styles.searchRow} pointerEvents="box-none">
            <PrimaryButton
              label={view.search === "searching" ? "Searching…" : "Search this area"}
              icon={Search}
              onPress={actions.searchThisArea}
            />
          </View>
        </View>
      ) : null}
      <Pressable
        testID="map-locate"
        onPress={actions.searchWider}
        accessibilityRole="button"
        accessibilityLabel="Back to the town centre"
        style={[
          styles.iconButton,
          styles.locate,
          { bottom: buttonsBottom + 2, backgroundColor: theme.card, borderColor: theme.line },
        ]}
      >
        <Icon icon={LocateFixed} />
      </Pressable>
      <View testID="map-credit-place" style={[styles.creditPlace, { bottom: creditBottom }]} pointerEvents="box-none">
        <Credit actions={actions} />
      </View>
      <View
        testID="map-sheet"
        onLayout={(e) => actions.layout({ bottom: e.nativeEvent.layout.height })}
        style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line }]}
      >
        <View style={[styles.handle, { backgroundColor: theme.line }]} />
        <Sheet view={view} actions={actions} />
      </View>
    </View>
  );
}

type Props = { view: MapScreenView; actions: MapActions };

// The drawn town and the price pins. A drag moves the map; screen readers get move actions instead.
function MapArea({ view, actions }: Props) {
  const theme = useTheme();
  const latest = useRef(actions);
  latest.current = actions;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 4,
        onPanResponderMove: (_e, g) => latest.current.drag(g.dx, g.dy),
        onPanResponderRelease: (_e, g) => latest.current.dragEnd(g.dx, g.dy),
        onPanResponderTerminate: (_e, g) => latest.current.dragEnd(g.dx, g.dy),
      }),
    [],
  );
  const { scale, origins } = baseTiles(view.anchor, view.size);
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => actions.layout({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
      {...pan.panHandlers}
    >
      <View
        testID="map"
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityLabel={`Map of ${view.area}`}
        accessibilityActions={[
          { name: "north", label: "Move map north" },
          { name: "south", label: "Move map south" },
          { name: "east", label: "Move map east" },
          { name: "west", label: "Move map west" },
        ]}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName;
          if (name === "north" || name === "south" || name === "east" || name === "west") actions.move(name);
        }}
      >
        <Svg width={view.size.width} height={view.size.height}>
          <Rect width={view.size.width} height={view.size.height} fill={theme.mapLand} />
          {origins.map((o) => (
            <G key={`${o.x},${o.y}`} transform={`translate(${o.x} ${o.y}) scale(${scale})`}>
              <TownBase />
            </G>
          ))}
        </Svg>
      </View>
      {view.pins.map((pin) => (
        <Pin key={pin.id} pin={pin} onPress={() => actions.tapPin(pin.id)} />
      ))}
    </View>
  );
}

// The simple town drawing from design/map.html: parks, the river, main roads and streets.
function TownBase() {
  const theme = useTheme();
  return (
    <>
      <Rect width={baseDrawing.width} height={baseDrawing.height} fill={theme.mapLand} />
      <Path d="M250 120h130v140H250z" fill={theme.mapPark} />
      <Path d="M20 560c40-30 110-20 120 30s-60 80-110 60-40-60-10-90z" fill={theme.mapPark} />
      <Path
        d="M-20 470C80 430 140 520 220 480S340 400 430 440"
        fill="none"
        stroke={theme.mapWater}
        strokeWidth={26}
        strokeLinecap="round"
      />
      <Path
        d="M0 300H400M180 0V800M0 680L400 600"
        fill="none"
        stroke={theme.mapMajorRoad}
        strokeWidth={14}
        strokeLinecap="round"
      />
      <Path
        d="M0 180H400M0 390H400M80 0V800M300 0V800M0 80L400 260M120 800L260 400M0 740H400M240 300V480"
        fill="none"
        stroke={theme.mapRoad}
        strokeWidth={8}
        strokeLinecap="round"
      />
    </>
  );
}

// A price pill whose bottom middle sits on the listing's spot.
const pinBox = { width: 160, height: 44 };

function Pin({ pin, onPress }: { pin: MapPin; onPress: () => void }) {
  const theme = useTheme();
  const colour = pin.selected ? theme.onPrimary : pin.free ? theme.secondary : theme.text;
  return (
    <View
      pointerEvents="box-none"
      style={[styles.pinBox, { left: pin.x - pinBox.width / 2, top: pin.y - pinBox.height }]}
    >
      <Pressable
        testID="map-pin"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={pin.label}
        accessibilityState={{ selected: pin.selected }}
        style={[
          styles.pin,
          pin.selected
            ? { backgroundColor: theme.primary, borderColor: theme.primary, minHeight: 40 }
            : { backgroundColor: theme.card, borderColor: theme.line },
        ]}
      >
        <Text style={[styles.pinText, { color: colour }, pin.selected ? { fontSize: fontSize.md } : null]}>
          {pin.text}
        </Text>
      </Pressable>
    </View>
  );
}

// Who supplies the map: 'OpenFreeMap © OpenMapTiles' and 'Data from OpenStreetMap', wrapping when the text is large.
function Credit({ actions }: { actions: MapActions }) {
  const theme = useTheme();
  const link = (credit: MapCredit, label: string = credit.name) => (
    <Pressable
      onPress={() => actions.openCredit(credit)}
      accessibilityRole="link"
      accessibilityLabel={label}
      hitSlop={creditSlop}
      style={styles.creditLink}
    >
      <Body size="xs" tone="secondary" style={styles.creditText}>
        {label}
      </Body>
    </Pressable>
  );
  return (
    <View
      testID="map-credit"
      onLayout={(e) => actions.layout({ credit: e.nativeEvent.layout.height })}
      style={[styles.credit, { backgroundColor: theme.card }]}
    >
      <View style={styles.creditPair}>
        {link(mapCredits.openFreeMap)}
        <Body size="xs" tone="secondary" style={styles.creditText}>
          {" © "}
        </Body>
        {link(mapCredits.openMapTiles)}
      </View>
      {link(mapCredits.openStreetMap, `Data from ${mapCredits.openStreetMap.name}`)}
    </View>
  );
}

// The bottom sheet: the count and chosen card, or the empty, loading or error version.
function Sheet({ view, actions }: Props) {
  const theme = useTheme();
  if (view.status === "loading") {
    const sk = { backgroundColor: theme.skeleton };
    return (
      <>
        <View accessibilityLiveRegion="polite">
          <Body size="sm" tone="secondary">
            Searching this area…
          </Body>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.mini, { borderColor: theme.line }]}
        >
          <View style={[styles.thumb, sk]} />
          <View style={[styles.miniBody, styles.grow]}>
            <View style={[styles.skLine, sk, { height: 20 }]} />
            <View style={[styles.skLine, sk, { height: 16, width: "60%" }]} />
          </View>
        </View>
      </>
    );
  }
  if (view.status === "error") {
    return (
      <Message title="The map couldn’t load results" body="Check your connection and try again.">
        <PrimaryButton label="Try again" icon={RotateCw} onPress={actions.retry} />
      </Message>
    );
  }
  if (view.status === "empty") {
    return (
      <Message title="Nothing in this area" body="Zoom out or move the map, then search again.">
        <PrimaryButton label="Search a wider area" onPress={actions.searchWider} />
      </Message>
    );
  }
  return (
    <>
      <View style={styles.sheetHead}>
        <Body style={styles.bold}>{view.count}</Body>
        <TextButton label="List" onPress={actions.openList} />
      </View>
      {view.card ? <MiniCard card={view.card} onPress={() => view.card && actions.openListing(view.card.id)} /> : null}
    </>
  );
}

function MiniCard({ card, onPress }: { card: MapCard; onPress: () => void }) {
  const theme = useTheme();
  const [failed, setFailed] = useState(false);
  return (
    <Pressable
      testID="map-card"
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.mini, { backgroundColor: theme.card, borderColor: theme.line }]}
    >
      <View style={[styles.thumb, { backgroundColor: theme.quiet }]}>
        {card.photo && !failed ? (
          <Image
            source={{ uri: card.photo }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            onError={() => setFailed(true)}
            accessible={false}
          />
        ) : null}
      </View>
      <View style={[styles.miniBody, styles.grow]}>
        <Heading level={3} style={styles.miniTitle}>
          {card.title}
        </Heading>
        <View style={styles.meta}>
          <Body size="sm" tone="secondary">
            {card.when}
          </Body>
          <Body size="sm" style={styles.bold}>
            {card.price}
          </Body>
          <Body size="sm" style={[styles.bold, { color: theme.secondary }]}>
            {card.distance}
          </Body>
        </View>
        {card.labels.length > 0 ? (
          <View style={styles.tags}>
            {card.labels.map((badge) => (
              <LabelBadge key={badge.text} {...badge} />
            ))}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

function Message({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <View style={styles.message}>
      <Heading level={2} style={styles.center}>
        {title}
      </Heading>
      <Body tone="secondary" style={[styles.center, styles.narrow]}>
        {body}
      </Body>
      <View style={styles.centreRow}>{children}</View>
    </View>
  );
}

// The gap under and over the credit. Its links can be tapped that far outside their words, and its rows and links are
// twice that apart, so no two tap areas overlap and none reaches a button or the card.
const creditGap = space[1];
const creditSlop = { top: creditGap, bottom: creditGap, left: creditGap, right: creditGap };

const styles = StyleSheet.create({
  // A drag with a mouse (web) moves the map instead of selecting its words.
  screen: { flex: 1, overflow: "hidden", userSelect: "none" },
  top: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: space[4], gap: space[2] },
  preview: { marginHorizontal: -space[4], paddingHorizontal: space[4], paddingVertical: space[2] },
  searchbox: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
    minHeight: 48,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    borderWidth,
    marginTop: space[2],
  },
  area: { flex: 1, fontWeight: "600" },
  bleed: { marginHorizontal: -space[4], flexGrow: 0 },
  scroller: { paddingHorizontal: space[4], gap: space[2] },
  pinBox: {
    position: "absolute",
    width: pinBox.width,
    height: pinBox.height,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  pin: {
    minWidth: 44,
    minHeight: 32,
    paddingVertical: space[1],
    paddingHorizontal: space[3],
    borderRadius: radius.pill,
    borderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  pinText: { fontWeight: "700", fontSize: fontSize.sm },
  searchArea: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: space[2] },
  searchRow: { flexDirection: "row", justifyContent: "center" },
  searchFailed: {
    marginHorizontal: space[4],
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    borderRadius: radius.thumb,
    borderWidth,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    borderWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  locate: { position: "absolute", right: space[4] },
  creditPlace: { position: "absolute", left: space[4], right: space[4], alignItems: "flex-start" },
  // Fully round on one line; the card's corner once it wraps, so the corners stay clear of the words.
  credit: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 2 * creditGap,
    rowGap: 2 * creditGap,
    maxWidth: "100%",
    paddingHorizontal: space[3],
    borderRadius: radius.card,
  },
  creditPair: { flexDirection: "row", flexWrap: "wrap", rowGap: 2 * creditGap, flexShrink: 1 },
  creditLink: { flexShrink: 1 },
  creditText: { lineHeight: 24, textDecorationLine: "underline" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: borderWidth,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingTop: space[2],
    paddingHorizontal: space[4],
    paddingBottom: space[4],
    gap: space[3],
  },
  handle: { width: 40, height: 4, borderRadius: radius.pill, alignSelf: "center" },
  sheetHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space[2] },
  bold: { fontWeight: "700" },
  mini: {
    flexDirection: "row",
    gap: space[3],
    borderWidth,
    borderRadius: radius.card,
    padding: space[2],
  },
  thumb: { width: 96, minHeight: 96, borderRadius: radius.thumb, overflow: "hidden" },
  miniBody: { gap: space[1], justifyContent: "center", paddingRight: space[2] },
  miniTitle: { fontSize: fontSize.md, lineHeight: 20 },
  grow: { flex: 1 },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: space[3] },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space[1] },
  skLine: { borderRadius: radius.thumb },
  message: { alignItems: "center", gap: space[4], paddingVertical: space[4] },
  center: { textAlign: "center" },
  // A row centres the button even though the button itself sits at the start of its line.
  centreRow: { alignSelf: "stretch", flexDirection: "row", justifyContent: "center" },
  narrow: { maxWidth: 320 },
});
