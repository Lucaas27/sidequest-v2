import { borderWidth, fontSize, radius, space } from "@app/ui";
import {
  Body,
  Chip,
  Heading,
  Icon,
  LabelBadge,
  PrimaryButton,
  SecondaryButton,
  TextButton,
  useTheme,
} from "@app/ui/native";
import {
  ChevronDown,
  ChevronRight,
  createLucideIcon,
  LocateFixed,
  Repeat,
  RotateCw,
  Search,
  SlidersHorizontal,
} from "lucide-react-native";
import { type ReactNode, useState } from "react";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { approximateEdge, areaSize, pinTip, roundPinSize } from "./groups.logic";
import { buttonsBottom, creditGap, type MapCard, type MapCredit, mapCredits, type SpotList } from "./map.logic";
import { StreetMap } from "./street-map";
import type { StreetMapMarker } from "./street-map.types";
import { type MapActions, type MapGroup, type MapMark, type MapPin, type MapScreenView, useMap } from "./use-map";

// The Map tab, built to design/map.html (and its empty, loading and error versions). It only shows things;
// the pins, words and taps come from useMap.
export function MapScreen() {
  const { view, actions } = useMap();
  const theme = useTheme();
  // From the bottom up: the card, the credit, then the buttons, with the same small gap between each.
  const creditBottom = view.covered.bottom + creditGap;
  const buttons = buttonsBottom({ bottom: view.covered.bottom, credit: view.creditHeight });
  return (
    <View style={[styles.screen, { backgroundColor: theme.mapLand }]}>
      <MapArea view={view} actions={actions} />
      {view.noMap ? <NoMap top={view.covered.top} bottom={buttons} /> : null}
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
        <View testID="map-search" style={[styles.searchArea, { bottom: buttons }]} pointerEvents="box-none">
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
      {view.noMap ? null : (
        <Pressable
          testID="map-locate"
          onPress={actions.searchWider}
          accessibilityRole="button"
          accessibilityLabel="Back to the town centre"
          style={[
            styles.iconButton,
            styles.locate,
            { bottom: buttons + 2, backgroundColor: theme.card, borderColor: theme.line },
          ]}
        >
          <Icon icon={LocateFixed} />
        </Pressable>
      )}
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

// On the web the street map itself carries the name and moves with the arrow keys and zooms with plus and minus.
const web = Platform.OS === "web";

// The part of each kind of pin that is on its spot, and its marker's id. A marker keeps its first anchor, so an
// approximate pin, which is centred, gets an id of its own.
const anchors = { pill: "bottom", round: "center", under: "top" } as const;
const standing = (mark: MapMark) =>
  mark.place === "pill" && mark.approximate
    ? ({ id: `approx:${mark.id}`, anchor: "center" } as const)
    : { id: mark.id, anchor: anchors[mark.place] };

// The streets with the price pins and round pins standing on them, and a circle under a chosen approximate one. Screen
// readers get the map's name and its move and zoom actions from a plain View under the streets: around them, it would hide
// the pins.
function MapArea({ view, actions }: Props) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const label = `Map of ${view.area}`;
  const markers: StreetMapMarker[] = view.marks.map((mark) => ({
    ...standing(mark),
    lat: mark.lat,
    lng: mark.lng,
    level: mark.selected ? "top" : "usual",
    node:
      mark.place === "pill" ? (
        <Pin pin={mark} onPress={() => actions.tapPin(mark.id)} />
      ) : (
        <Group group={mark} onPress={() => actions.tapGroup(mark)} />
      ),
  }));
  for (const mark of view.marks) {
    if (mark.place !== "pill" || !mark.selected || !mark.approximate) continue;
    const size = areaSize(mark.text, fontScale);
    const { lat, lng } = mark;
    const node = <Area size={size} />;
    markers.push({ id: `area:${mark.id}`, lat, lng, anchor: "center", level: "behind", size, node });
  }
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => actions.layout({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <View
        testID="map"
        style={StyleSheet.absoluteFill}
        pointerEvents={view.noMap ? "none" : "auto"}
        accessible={!web && !view.noMap}
        aria-hidden={web || view.noMap}
        accessibilityLabel={label}
        accessibilityActions={[
          { name: "north", label: "Move map north" },
          { name: "south", label: "Move map south" },
          { name: "east", label: "Move map east" },
          { name: "west", label: "Move map west" },
          { name: "zoomIn", label: "Zoom in" },
          { name: "zoomOut", label: "Zoom out" },
        ]}
        onAccessibilityAction={(e) => {
          const name = e.nativeEvent.actionName;
          if (name === "north" || name === "south" || name === "east" || name === "west") actions.move(name);
          else if (name === "zoomIn") actions.zoom("in");
          else if (name === "zoomOut") actions.zoom("out");
        }}
      />
      <StreetMap
        // Trying again makes the map afresh.
        key={view.attempt}
        theme={theme}
        target={view.target}
        minZoom={view.zoom.min}
        maxZoom={view.zoom.max}
        label={label}
        markers={markers}
        covered={view.noMap}
        onSettle={actions.settle}
        onStreets={actions.streetsArrived}
        onCannotDraw={actions.cannotDraw}
      />
    </View>
  );
}

// The folded map from design/map-offline.html with a line across it. Lucide has no such icon.
const MapCrossedOut = createLucideIcon("map-crossed-out", [
  ["path", { d: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z", key: "map" }],
  ["path", { d: "M4 3l16 18", key: "line" }],
]);

// Lies over the whole map when the streets can't load. Its words stand in the middle of the part between the top bar
// and the credit. A short screen has no room for the icon.
function NoMap({ top, bottom }: { top: number; bottom: number }) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  return (
    <View
      testID="map-no-map"
      accessibilityLiveRegion="polite"
      style={[styles.noMap, { backgroundColor: theme.mapLand, paddingTop: top, paddingBottom: bottom }]}
    >
      {height < 700 ? null : <Icon icon={MapCrossedOut} size={24} />}
      <Heading level={2} style={styles.center}>
        The map can’t load
      </Heading>
      <Body tone="secondary" style={[styles.center, styles.narrow]}>
        Check your connection. You can still see what’s on in the list.
      </Body>
    </View>
  );
}

// A price pill with a tip whose point is on the listing's spot. The part that takes taps ends at that point. It is taller
// than the pill and no wider, so it does not cover the pins beside it. An approximate place has a dashed pill without a
// tip instead, whose middle is on the spot.
function Pin({ pin, onPress }: { pin: MapPin; onPress: () => void }) {
  const theme = useTheme();
  const colour = pin.selected ? theme.onPrimary : pin.free ? theme.secondary : theme.text;
  const fill = pin.selected
    ? { backgroundColor: theme.primary, borderColor: theme.primary }
    : { backgroundColor: theme.card, borderColor: pin.approximate ? theme.textSecondary : theme.line };
  return (
    <Pressable
      testID="map-pin"
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={pin.label}
      accessibilityState={{ selected: pin.selected }}
      style={[styles.pinTap, pin.approximate ? styles.pinTapCentred : styles.pinTapAbove]}
    >
      <View
        testID="map-pin-pill"
        style={[styles.pin, fill, pin.selected ? { minHeight: 40 } : pin.approximate ? styles.pinDashed : null]}
      >
        {pin.approximate ? null : <View testID="map-pin-tip" style={[styles.tip, fill]} />}
        <Text style={[styles.pinText, { color: colour }, pin.selected ? { fontSize: fontSize.md } : null]}>
          {pin.text}
        </Text>
      </View>
    </Pressable>
  );
}

// The dashed circle around a chosen approximate place, from design/map-approx.html. It means "around here" and measures
// nothing. Only the fill is see-through.
function Area({ size }: { size: number }) {
  const { primary } = useTheme();
  return (
    <View testID="map-area" style={[styles.placeArea, { width: size, height: size, borderColor: primary }]}>
      <View style={[styles.placeAreaFill, { backgroundColor: primary }]} />
    </View>
  );
}

// The round pin of a group. The chosen one's list is already open, so it takes no taps. The space above a pin that hangs
// under it lies behind the chosen one.
function Group({ group, onPress }: { group: MapGroup; onPress: () => void }) {
  return (
    <View style={{ paddingTop: group.below }} pointerEvents="box-none">
      <RoundPin
        text={group.text}
        label={group.label}
        chosen={group.selected}
        onPress={group.selected ? undefined : onPress}
      />
    </View>
  );
}

// A round pin that stands for several sidequests. Without onPress it is only a picture.
type RoundPinProps = { text: string; label: string; chosen: boolean; onPress?: () => void };
export function RoundPin({ text, label, chosen, onPress }: RoundPinProps) {
  const theme = useTheme();
  const size = roundPinSize(text, useWindowDimensions().fontScale);
  return (
    <Pressable
      testID="map-round-pin"
      onPress={onPress}
      disabled={!onPress}
      accessible
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={label}
      accessibilityState={{ selected: chosen }}
      style={[
        styles.roundPin,
        {
          width: size,
          height: size,
          backgroundColor: chosen ? theme.primary : theme.chipOn,
          borderColor: theme.card,
        },
      ]}
    >
      <Text style={[styles.pinText, { fontSize: fontSize.md, color: chosen ? theme.onPrimary : theme.onChipOn }]}>
        {text}
      </Text>
    </Pressable>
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

// The bottom sheet: the count and chosen card, the list for one spot, or the empty, loading or error version. Without a map, the count and
// card come with a way to the list and another try, also when nothing is in the area.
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
  const card = view.card;
  const miniCard = card ? <MiniCard card={card} onPress={() => actions.openListing(card.id)} /> : null;
  if (view.noMap) {
    return (
      <>
        <Body style={styles.bold}>{view.count}</Body>
        {miniCard}
        <View style={styles.noMapButtons}>
          <SecondaryButton label="Try again" block={false} onPress={actions.retry} />
          <View style={styles.restOfRow}>
            <PrimaryButton label="See the list" block onPress={actions.openList} />
          </View>
        </View>
      </>
    );
  }
  if (view.status === "empty") {
    return (
      <Message title="Nothing in this area" body="Zoom out or move the map, then search again.">
        <PrimaryButton label="Search a wider area" onPress={actions.searchWider} />
      </Message>
    );
  }
  if (view.spot) return <Spot spot={view.spot} actions={actions} />;
  return (
    <>
      <View style={styles.sheetHead}>
        <Body style={styles.bold}>{view.count}</Body>
        <TextButton label="List" onPress={actions.openList} />
      </View>
      {miniCard}
    </>
  );
}

// The dashed circle with a dot from design/map-approx.html. Lucide's has other dashes and a smaller dot.
const ApproximatePlace = createLucideIcon("approximate-place", [
  ["circle", { cx: "12", cy: "12", r: "9", strokeDasharray: "3 3", key: "area" }],
  ["circle", { cx: "12", cy: "12", r: "2", key: "dot" }],
]);

// Says that a place is approximate. Long words wrap beside the icon.
function PlaceNote({ text }: { text: string }) {
  const theme = useTheme();
  return (
    <View style={styles.placeNote}>
      <View style={styles.placeNoteIcon}>
        <Icon icon={ApproximatePlace} size={16} color={theme.textSecondary} />
      </View>
      <Body size="sm" tone="secondary" style={styles.placeNoteText}>
        {text}
      </Body>
    </View>
  );
}

// Everything at one spot, from design/map-group.html. A long list scrolls, so part of the map stays in view.
function Spot({ spot, actions }: { spot: SpotList; actions: MapActions }) {
  const theme = useTheme();
  const { height } = useWindowDimensions();
  return (
    <>
      <View style={styles.sheetHead}>
        <View accessibilityLiveRegion="polite" style={styles.shrink}>
          <Body style={styles.bold}>{spot.title}</Body>
        </View>
        <TextButton label="Close" onPress={actions.closeSpot} />
      </View>
      <ScrollView testID="map-spot-list" style={[styles.spotList, { maxHeight: Math.round(height * spotListShare) }]}>
        {spot.rows.map((row) => (
          <Pressable
            key={row.id}
            testID="map-spot-row"
            onPress={() => actions.openListing(row.id)}
            accessibilityRole="button"
            accessibilityLabel={`${row.title}, ${row.detail}, ${row.price}${row.approximate ? ", approximate place" : ""}`}
            style={[styles.spotRow, { borderColor: theme.line }]}
          >
            <View style={styles.grow}>
              <Body style={styles.spotTitle}>{row.title}</Body>
              <Body size="sm" tone="secondary">
                {row.detail}
              </Body>
              {row.approximate ? <PlaceNote text="Approximate place" /> : null}
            </View>
            <Body style={styles.bold}>{row.price}</Body>
            <Icon icon={ChevronRight} />
          </Pressable>
        ))}
      </ScrollView>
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
        {card.note ? <PlaceNote text={card.note} /> : null}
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

// The most of the screen height that the rows of a spot take before they scroll.
const spotListShare = 0.4;

// The links of the credit can be tapped as far outside their words as the gap around it, and its rows and links are twice
// that apart, so no two tap areas overlap and none reaches a button or the card.
const creditSlop = { top: creditGap, bottom: creditGap, left: creditGap, right: creditGap };

// The square that makes the tip of a price pin, from design/map.html.
const tipSide = 9;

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
  noMap: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: space[2],
    paddingHorizontal: space[6],
  },
  // The second button takes what is left of the row, or a row of its own when large text leaves no room.
  noMapButtons: { flexDirection: "row", flexWrap: "wrap", gap: space[2] },
  restOfRow: { flexGrow: 1 },
  pinTap: { minWidth: 44, minHeight: 44, alignItems: "center" },
  pinTapAbove: { justifyContent: "flex-end", paddingBottom: pinTip },
  pinTapCentred: { justifyContent: "center" },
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
  pinDashed: { borderWidth: approximateEdge, borderStyle: "dashed" },
  // A square turned on its corner, half behind the words. Its upper half covers the pill's own edge there, so no line
  // shows between them. The bottom is counted from the inside of that edge, so that the lowest corner is pinTip below
  // the pill: a turned square reaches further down than an unturned one, by half its diagonal less half its side.
  tip: {
    position: "absolute",
    left: "50%",
    bottom: (tipSide * (Math.SQRT2 - 1)) / 2 - pinTip - borderWidth,
    width: tipSide,
    height: tipSide,
    marginLeft: -tipSide / 2,
    borderRightWidth: borderWidth,
    borderBottomWidth: borderWidth,
    transform: [{ rotate: "45deg" }],
  },
  pinText: { fontWeight: "700", fontSize: fontSize.sm },
  placeArea: { borderRadius: radius.pill, borderWidth: 2, borderStyle: "dashed" },
  placeAreaFill: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, opacity: 0.14 },
  roundPin: { borderRadius: radius.pill, borderWidth: 2, alignItems: "center", justifyContent: "center" },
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
  shrink: { flexShrink: 1 },
  // As tall as its rows, up to the limit.
  spotList: { flexGrow: 0 },
  spotRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 60,
    borderTopWidth: borderWidth,
    paddingVertical: space[2],
  },
  spotTitle: { fontWeight: "700", lineHeight: 21 },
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
  placeNote: { flexDirection: "row", gap: space[1] },
  // Level with the first line of the words.
  placeNoteIcon: { marginTop: 2 },
  placeNoteText: { flexShrink: 1, lineHeight: 19 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: space[1] },
  skLine: { borderRadius: radius.thumb },
  message: { alignItems: "center", gap: space[4], paddingVertical: space[4] },
  center: { textAlign: "center" },
  // A row centres the button even though the button itself sits at the start of its line.
  centreRow: { alignSelf: "stretch", flexDirection: "row", justifyContent: "center" },
  narrow: { maxWidth: 320 },
});
