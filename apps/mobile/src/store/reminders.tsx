import { reminderPlan } from "@app/shared";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, Platform } from "react-native";
import { useListings } from "./listings";
import { usePhoneState } from "./phone-state";
import {
  type ReminderPermission,
  reminderChannel,
  reminderIdentifier,
  reminderPermission,
  reminderRequest,
  tappedListingId,
} from "./reminders.logic";

export type Reminders = {
  permission: ReminderPermission;
  // Opens this app's page in the phone's settings, where notifications can be turned back on.
  openSettings: () => void;
};

const openSettings = () => {
  void Linking.openSettings().catch((error: unknown) => console.warn("Could not open the phone's settings.", error));
};
const RemindersContext = createContext<Reminders>({ permission: "none", openSettings });

// Reminders are notifications the phone keeps itself, so they come without the network. Nothing happens on web.
export function RemindersProvider({ children }: { children: ReactNode }) {
  return Platform.OS === "web" ? children : <PhoneReminders>{children}</PhoneReminders>;
}

// A reminder that comes while the app is open still shows.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function readPermission(): Promise<ReminderPermission> {
  return reminderPermission(await Notifications.getPermissionsAsync());
}

function openTapped(response: unknown) {
  const id = tappedListingId(response);
  if (id) router.push({ pathname: "/listing/[id]", params: { id } });
}

function PhoneReminders({ children }: { children: ReactNode }) {
  const { state, ready } = usePhoneState();
  const { saved, savedReady, town } = useListings();
  const [permission, setPermission] = useState<ReminderPermission>("none");
  const asked = useRef(false);
  // Changes to the phone's reminders run one after another, so a quick save and unsave cannot cross.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  // What the phone says now, and again each time the person comes back to the app (perhaps from its settings).
  useEffect(() => {
    let cancelled = false;
    const check = () =>
      readPermission().then(
        (p) => {
          if (!cancelled) setPermission(p);
        },
        (error: unknown) => console.warn("Could not read the notification permission.", error),
      );
    void check();
    if (Platform.OS === "android") {
      void Notifications.setNotificationChannelAsync(reminderChannel, {
        name: "Saved reminders",
        importance: Notifications.AndroidImportance.HIGH,
      }).catch((error: unknown) => console.warn("Could not set up the reminders channel.", error));
    }
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void check();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  // Tapping a reminder opens its listing, also when the tap started the app.
  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(openTapped);
    void Notifications.getLastNotificationResponseAsync().then(openTapped, (error: unknown) =>
      console.warn("Could not read the last tapped notification.", error),
    );
    return () => sub.remove();
  }, []);

  const from = useMemo(() => (town ? { lat: town.lat, lng: town.lng } : null), [town]);
  // The real clock, not the listings' 'now': reminders come at real times.
  const plan = useMemo(
    () => (ready && savedReady ? reminderPlan(saved, state.reminderHours, new Date(), from) : null),
    [ready, savedReady, saved, state.reminderHours, from],
  );
  const planKey = plan === null ? null : JSON.stringify(plan);

  // The first time there is something to remind about, ask.
  useEffect(() => {
    if (permission !== "ask" || !plan?.length || asked.current) return;
    asked.current = true;
    Notifications.requestPermissionsAsync().then(
      (answer) => setPermission(reminderPermission(answer)),
      (error: unknown) => console.warn("Could not ask for notifications.", error),
    );
  }, [permission, plan]);

  // Cancel the app's waiting reminders and schedule the whole plan again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: planKey stands for plan, so equal plans do nothing
  useEffect(() => {
    if (permission !== "on" || plan === null) return;
    queue.current = queue.current
      .then(async () => {
        const waiting = await Notifications.getAllScheduledNotificationsAsync();
        for (const request of waiting) {
          if (reminderIdentifier(request.identifier)) {
            await Notifications.cancelScheduledNotificationAsync(request.identifier);
          }
        }
        for (const reminder of plan) {
          await Notifications.scheduleNotificationAsync(
            reminderRequest(reminder, Notifications.SchedulableTriggerInputTypes.DATE),
          );
        }
      })
      .catch((error: unknown) => console.warn("Could not set the reminders.", error));
  }, [permission, planKey]);

  const value = useMemo(() => ({ permission, openSettings }), [permission]);
  return <RemindersContext.Provider value={value}>{children}</RemindersContext.Provider>;
}

// Whether reminders can come, for the notes on Profile and Saved.
export function useReminders(): Reminders {
  return useContext(RemindersContext);
}
