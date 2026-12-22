// A stand-in for expo-notifications, the phone's own notification centre, which a test does not have. Every test
// gets it (jest.setup.ts); the app's own reminder code runs for real against it. Only what the app calls is here.

type Status = "granted" | "denied" | "undetermined";
type Request = {
  identifier: string;
  content: { title?: string; body?: string; data?: Record<string, unknown> };
  trigger: { type: string; date: Date | number; channelId?: string };
};
type ResponseListener = (response: unknown) => void;

export const phone = {
  // What the phone answers when asked, and what the person taps when the app asks.
  permission: "undetermined" as Status,
  answer: "granted" as Status,
  asked: 0,
  scheduled: [] as Request[],
  listeners: new Set<ResponseListener>(),
  lastResponse: null as unknown,
  reset() {
    phone.permission = "undetermined";
    phone.answer = "granted";
    phone.asked = 0;
    phone.scheduled = [];
    phone.listeners.clear();
    phone.lastResponse = null;
  },
  // The reminders waiting, soonest first, as plain values a test can compare.
  waiting() {
    return [...phone.scheduled]
      .map((r) => ({
        id: r.content.data?.listingId,
        at: new Date(r.trigger.date).toISOString(),
        title: r.content.title,
        body: r.content.body,
      }))
      .sort((a, b) => a.at.localeCompare(b.at));
  },
  // The person taps the notification with this identifier.
  tap(identifier: string) {
    const request = phone.scheduled.find((r) => r.identifier === identifier);
    if (!request) throw new Error(`no notification ${identifier}`);
    const response = { actionIdentifier: "expo.modules.notifications.actions.DEFAULT", notification: { request } };
    phone.lastResponse = response;
    for (const listener of phone.listeners) listener(response);
  },
};

const permissionReply = () => ({
  status: phone.permission,
  granted: phone.permission === "granted",
  canAskAgain: phone.permission === "undetermined",
  expires: "never",
});

export const notificationsModule = {
  SchedulableTriggerInputTypes: { DATE: "date", TIME_INTERVAL: "timeInterval" },
  AndroidImportance: { DEFAULT: 3, HIGH: 4 },
  DEFAULT_ACTION_IDENTIFIER: "expo.modules.notifications.actions.DEFAULT",
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  getPermissionsAsync: async () => permissionReply(),
  requestPermissionsAsync: async () => {
    phone.asked += 1;
    if (phone.permission === "undetermined") phone.permission = phone.answer;
    return permissionReply();
  },
  getAllScheduledNotificationsAsync: async () => [...phone.scheduled],
  cancelScheduledNotificationAsync: async (identifier: string) => {
    phone.scheduled = phone.scheduled.filter((r) => r.identifier !== identifier);
  },
  scheduleNotificationAsync: async (request: Request) => {
    if (phone.permission !== "granted") throw new Error("notifications are not allowed");
    phone.scheduled = [...phone.scheduled.filter((r) => r.identifier !== request.identifier), request];
    return request.identifier;
  },
  addNotificationResponseReceivedListener: (listener: ResponseListener) => {
    phone.listeners.add(listener);
    return { remove: () => phone.listeners.delete(listener) };
  },
  getLastNotificationResponseAsync: async () => phone.lastResponse,
};
