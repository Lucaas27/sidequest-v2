import { Check, X } from "lucide-react-native";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { borderWidth, radius, space, touchTarget } from "../tokens.ts";
import { TextButton } from "./buttons.tsx";
import { Chip } from "./chip.tsx";
import { Icon } from "./icon.tsx";
import { PrimaryButton } from "./primary-button.tsx";
import { Body, Heading } from "./text.tsx";
import { useTheme } from "./theme.tsx";

type SheetProps = { visible: boolean; title: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

/** A short sheet that slides up from the bottom, like the map's sheet: card colour, round top corners. It moves up above the keyboard. */
export function Sheet({ visible, title, onClose, children, footer }: SheetProps) {
  const theme = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={styles.wrap}>
        {/* The dimmed page behind the sheet; tapping it closes the sheet. */}
        <Pressable
          accessibilityLabel="Close sheet"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.dim, { backgroundColor: theme.text }]}
        />
        <View
          testID="sheet"
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: theme.card, borderColor: theme.line }]}
        >
          <View style={[styles.grab, { backgroundColor: theme.line }]} />
          <View style={styles.head}>
            <Heading level={2}>{title}</Heading>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={[styles.close, { backgroundColor: theme.quiet }]}
            >
              <Icon icon={X} />
            </Pressable>
          </View>
          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export type TownSheetRow = { slug: string; name: string; detail: string | null; selected: boolean };

type TownSheetProps = {
  visible: boolean;
  /** Towns in the order to show them (nearest first). */
  towns: TownSheetRow[];
  useLocation: boolean;
  /** A short line under 'Use my location', such as 'If it’s off, we show London'. */
  note?: string | null;
  onPick: (slug: string) => void;
  onToggleLocation: (on: boolean) => void;
  onClose: () => void;
};

/** The town picker: a 'Use my location' switch, then the towns as rows with a tick on the chosen one. */
export function TownSheet({ visible, towns, useLocation, note, onPick, onToggleLocation, onClose }: TownSheetProps) {
  const theme = useTheme();
  return (
    <Sheet visible={visible} title="Choose a town" onClose={onClose}>
      <View style={[styles.group, { backgroundColor: theme.quiet }]}>
        <View style={styles.row}>
          <View style={styles.rowText}>
            <Body style={styles.semibold}>Use my location</Body>
            {note ? (
              <Body size="sm" tone="secondary">
                {note}
              </Body>
            ) : null}
          </View>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel="Use my location"
            value={useLocation}
            onValueChange={onToggleLocation}
            trackColor={{ false: theme.line, true: theme.secondary }}
            thumbColor={theme.card}
          />
        </View>
      </View>
      <View style={[styles.group, { backgroundColor: theme.quiet }]}>
        {towns.map((t, i) => (
          <Pressable
            key={t.slug}
            testID="town-row"
            onPress={() => onPick(t.slug)}
            accessibilityRole="button"
            accessibilityLabel={t.name}
            accessibilityState={{ selected: t.selected }}
            style={[
              styles.row,
              i < towns.length - 1 ? { borderBottomColor: theme.line, borderBottomWidth: borderWidth } : null,
            ]}
          >
            <View style={styles.rowText}>
              <Body style={t.selected ? styles.bold : styles.semibold}>{t.name}</Body>
              {t.detail ? (
                <Body size="sm" tone="secondary">
                  {t.detail}
                </Body>
              ) : null}
            </View>
            {t.selected ? <Icon icon={Check} color={theme.secondary} /> : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

type InfoSheetProps = {
  visible: boolean;
  title: string;
  /** Short paragraphs, shown one under the other. */
  lines: string[];
  /** The words on the button that closes the sheet. */
  doneLabel?: string;
  onClose: () => void;
};

/** A short sheet of plain words with one button, such as 'Accounts are coming soon'. */
export function InfoSheet({ visible, title, lines, doneLabel = "OK", onClose }: InfoSheetProps) {
  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={onClose}
      footer={<PrimaryButton label={doneLabel} block onPress={onClose} />}
    >
      {lines.map((line) => (
        <Body key={line} tone="secondary">
          {line}
        </Body>
      ))}
    </Sheet>
  );
}

export type FilterSheetGroup = {
  key: string;
  title: string;
  /** True when several can be on at once, such as moods. */
  multi: boolean;
  options: { value: string; label: string; selected: boolean }[];
};

type FilterSheetProps = {
  visible: boolean;
  title: string;
  /** One group (a single pill) or all of them ('All filters'). */
  groups: FilterSheetGroup[];
  /** The words on the button that closes the sheet, such as 'Show 7 sidequests'. */
  doneLabel: string;
  onChoose: (key: string, value: string) => void;
  onClose: () => void;
  /** Resets the filters and leaves the sheet open. The 'Clear all' link shows only with this and canClear. */
  onClear?: () => void;
  /** True while a filter is on, so there is something to clear. */
  canClear?: boolean;
};

/** The filter picker: each group's choices as chips. Taps are passed on; the chosen chips come back selected. */
export function FilterSheet({
  visible,
  title,
  groups,
  doneLabel,
  onChoose,
  onClose,
  onClear,
  canClear,
}: FilterSheetProps) {
  return (
    <Sheet
      visible={visible}
      title={title}
      onClose={onClose}
      footer={
        <View style={styles.footer}>
          {onClear && canClear ? (
            <View style={styles.clear}>
              <TextButton label="Clear all" onPress={onClear} />
            </View>
          ) : null}
          <PrimaryButton label={doneLabel} block onPress={onClose} />
        </View>
      }
    >
      {groups.map((g) => (
        <View key={g.key} style={styles.filterGroup}>
          {groups.length > 1 ? (
            <View style={styles.groupHead}>
              <Heading level={3}>{g.title}</Heading>
            </View>
          ) : null}
          <View style={styles.chips}>
            {g.options.map((o) => (
              <Chip key={o.value} label={o.label} selected={o.selected} onPress={() => onChoose(g.key, o.value)} />
            ))}
          </View>
        </View>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "flex-end" },
  dim: { opacity: 0.4 },
  sheet: {
    maxHeight: "85%",
    flexShrink: 1,
    borderTopWidth: borderWidth,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    paddingTop: space[2],
    paddingHorizontal: space[4],
    // Room for the home bar on phones without a button.
    paddingBottom: space[6],
    gap: space[3],
  },
  grab: { alignSelf: "center", width: 40, height: 4, borderRadius: radius.pill },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] },
  close: {
    width: touchTarget.ios,
    height: touchTarget.ios,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { flexGrow: 0 },
  bodyContent: { gap: space[4], paddingBottom: space[2] },
  group: { borderRadius: radius.card, paddingHorizontal: space[4], paddingVertical: space[1] },
  row: { flexDirection: "row", alignItems: "center", gap: space[3], minHeight: 56, paddingVertical: space[2] },
  rowText: { flex: 1, gap: 2 },
  bold: { fontWeight: "700" },
  semibold: { fontWeight: "600" },
  filterGroup: { gap: space[2] },
  groupHead: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space[3] },
  footer: { gap: space[1] },
  clear: { alignItems: "center" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space[2] },
});
