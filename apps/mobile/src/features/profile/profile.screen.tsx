import { borderWidth, radius, space } from "@app/ui";
import {
  Body,
  FilterSheet,
  Heading,
  Icon,
  InfoSheet,
  PrimaryButton,
  TextButton,
  TownSheet,
  useTheme,
} from "@app/ui/native";
import { useLocalSearchParams } from "expo-router";
import { Check, ChevronRight } from "lucide-react-native";
import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { devEnabled } from "../../dev/dev-enabled";
import { DevLink } from "../../dev/dev-link";
import { RemindersOffNote } from "../../ui/reminders-off-note";
import { DeleteSheet } from "./delete-sheet";
import { accountPreview, benefits, moneyLines, signInPreview, weeklyEmailPreview } from "./profile.logic";
import { SignInSheet } from "./sign-in-sheet";
import { useProfile } from "./use-profile";

// Profile, built to design/profile.html. It only shows things; the words and taps come from useProfile.
export function ProfileScreen() {
  const params = useLocalSearchParams<{
    reminders?: string;
    signIn?: string;
    account?: string;
    weeklyEmail?: string;
    link?: string;
    email?: string;
    code?: string;
  }>();
  const { view, actions } = useProfile(
    params.reminders === "off" && devEnabled(),
    devEnabled() ? signInPreview(params.signIn) : null,
    params,
    devEnabled() ? accountPreview(params.account) : null,
    devEnabled() ? weeklyEmailPreview(params.weeklyEmail) : null,
  );
  const theme = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.head}>
          <Heading>Profile</Heading>
        </View>

        {view.signedIn ? (
          <View style={[styles.panel, styles.signedIn, { backgroundColor: theme.quiet }]}>
            <Body style={styles.semibold}>{`Signed in as ${view.signedIn.email}`}</Body>
            <TextButton label={view.signedIn.signOut} onPress={actions.signOut} />
          </View>
        ) : (
          <View style={[styles.panel, { backgroundColor: theme.quiet }]}>
            <Heading level={2}>Make Sidequest yours</Heading>
            <View style={styles.benefits}>
              {benefits.map((b) => (
                <View key={b} style={styles.benefit}>
                  <Icon icon={Check} size={16} color={theme.secondary} />
                  <Body size="sm" tone="secondary" style={styles.flex}>
                    {b}
                  </Body>
                </View>
              ))}
            </View>
            <PrimaryButton label="Sign in or join free" block onPress={actions.openSignIn} />
          </View>
        )}

        <Section title="Your town">
          <LinkRow
            title="Town"
            note="Nearest first when location is on"
            value={view.town}
            onPress={actions.openTowns}
          />
          <SwitchRow
            title="Use my location"
            note={view.locationNote}
            value={view.useLocation}
            onChange={actions.setUseLocation}
            last
          />
        </Section>

        <Section title="What you like">
          <LinkRow title="Budget" value={view.budget} onPress={() => actions.openFilter("budget")} />
          <LinkRow title="Distance" value={view.distance} onPress={() => actions.openFilter("distance")} />
          <LinkRow title="Moods" value={view.moods} onPress={() => actions.openFilter("mood")} />
          <SwitchRow title="Show family picks first" value={view.familyFirst} onChange={actions.setFamilyFirst} last />
        </Section>

        <Section title="Staying in touch">
          <SwitchRow
            title="Weekly email"
            note={view.weeklyEmail.note}
            problem={view.weeklyEmail.problem}
            value={view.weeklyEmail.on}
            faded={view.weeklyEmail.needsAccount}
            onChange={actions.setWeeklyEmail}
          />
          <LinkRow
            title="Saved reminders"
            note="Before each saved sidequest starts"
            value={view.reminder}
            onPress={actions.openReminders}
            last={!view.remindersOff}
          />
          {view.remindersOff ? (
            <View style={styles.offNote}>
              <RemindersOffNote text={view.remindersOff} onOpenSettings={actions.openSettings} />
            </View>
          ) : null}
        </Section>

        <Section title="About">
          <LinkRow title="Is Sidequest free?" onPress={actions.openMoney} />
          <LinkRow title="Privacy" onPress={view.hasLinks.privacy ? actions.openPrivacy : undefined} />
          <LinkRow
            title="Help and feedback"
            onPress={view.hasLinks.help ? actions.openHelp : undefined}
            last={!view.signedIn}
          />
          {view.signedIn ? <LinkRow title="Delete my account" onPress={actions.openDelete} last /> : null}
        </Section>

        {/* Staging only: the way into the developer screen. Not in the mockup and never shown in production. */}
        <View style={styles.dev}>
          <DevLink color={theme.textSecondary} />
        </View>
      </ScrollView>

      <TownSheet
        visible={view.townSheet.open}
        towns={view.townSheet.towns}
        useLocation={view.useLocation}
        note={view.locationNote}
        onPick={actions.pickTown}
        onToggleLocation={actions.setUseLocation}
        onClose={actions.closeSheet}
      />
      <FilterSheet
        visible={view.filterSheet.open}
        title={view.filterSheet.title}
        groups={view.filterSheet.groups}
        doneLabel="Done"
        onChoose={actions.chooseFilter}
        onClose={actions.closeSheet}
      />
      <FilterSheet
        visible={view.reminderSheet.open}
        title="Saved reminders"
        groups={view.reminderSheet.groups}
        doneLabel="Done"
        onChoose={(_key, value) => actions.chooseReminder(value)}
        onClose={actions.closeSheet}
      />
      <SignInSheet
        view={view.signInSheet}
        onType={actions.typeSignIn}
        onSubmit={actions.submitSignIn}
        onContinueWith={actions.continueWith}
        onBack={actions.backToEmail}
        onClose={actions.closeSignIn}
      />
      <DeleteSheet view={view.deleteSheet} onDelete={actions.deleteAccount} onClose={actions.closeDelete} />
      <InfoSheet
        visible={view.moneySheetOpen}
        title="Is Sidequest free?"
        lines={moneyLines}
        onClose={actions.closeSheet}
      />
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <Heading level={2}>{title}</Heading>
      <View style={[styles.group, { backgroundColor: theme.card, borderColor: theme.line }]}>{children}</View>
    </View>
  );
}

function RowText({ title, note, problem }: { title: string; note?: string; problem?: string | null }) {
  const theme = useTheme();
  return (
    <View style={styles.rowText}>
      <Body>{title}</Body>
      {note ? (
        <Body size="sm" tone="secondary">
          {note}
        </Body>
      ) : null}
      {problem ? (
        <View accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Body size="sm" style={{ color: theme.primary }}>
            {problem}
          </Body>
        </View>
      ) : null}
    </View>
  );
}

function useRowStyle(last: boolean) {
  const theme = useTheme();
  return [styles.row, last ? null : { borderBottomColor: theme.line, borderBottomWidth: borderWidth }];
}

// A row that opens something: the title, an optional value on the right and an arrow.
function LinkRow({
  title,
  note,
  value,
  onPress,
  last = false,
}: {
  title: string;
  note?: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
}) {
  const theme = useTheme();
  const rowStyle = useRowStyle(last);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityState={{ disabled: !onPress }}
      style={rowStyle}
    >
      <RowText title={title} note={note} />
      {value ? (
        <Body size="sm" tone="secondary" style={styles.value}>
          {value}
        </Body>
      ) : null}
      <Icon icon={ChevronRight} color={theme.textSecondary} />
    </Pressable>
  );
}

// A row with an on/off switch, and what went wrong with it. A faded switch still takes taps: the mockup draws the weekly
// email so when it needs an account.
function SwitchRow({
  title,
  note,
  problem,
  value,
  onChange,
  faded = false,
  last = false,
}: {
  title: string;
  note?: string;
  problem?: string | null;
  value: boolean;
  onChange: (on: boolean) => void;
  faded?: boolean;
  last?: boolean;
}) {
  const theme = useTheme();
  const rowStyle = useRowStyle(last);
  return (
    <View style={rowStyle}>
      <RowText title={title} note={note} problem={problem} />
      <Switch
        accessibilityRole="switch"
        accessibilityLabel={title}
        accessibilityState={{ checked: value }}
        value={value}
        onValueChange={onChange}
        trackColor={{ false: theme.line, true: theme.secondary }}
        thumbColor={theme.card}
        style={faded ? styles.faded : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: space[4], paddingBottom: space[7] },
  head: { paddingTop: space[2], paddingBottom: space[4] },
  panel: { gap: space[3], borderRadius: radius.card, paddingVertical: space[5], paddingHorizontal: space[4] },
  // The link below brings its own room, so the panel needs less at the bottom.
  signedIn: { gap: space[1], paddingBottom: space[2] },
  semibold: { fontWeight: "600" },
  benefits: { gap: space[2] },
  benefit: { flexDirection: "row", alignItems: "flex-start", gap: space[2] },
  flex: { flex: 1 },
  section: { marginTop: space[6], gap: space[3] },
  group: { borderRadius: radius.card, borderWidth, paddingHorizontal: space[4] },
  row: { flexDirection: "row", alignItems: "center", gap: space[3], minHeight: 56, paddingVertical: space[2] },
  rowText: { flex: 1 },
  value: { textAlign: "right" },
  faded: { opacity: 0.6 },
  offNote: { marginHorizontal: -space[3], marginVertical: space[3] },
  dev: { marginTop: space[6], alignItems: "center" },
});
