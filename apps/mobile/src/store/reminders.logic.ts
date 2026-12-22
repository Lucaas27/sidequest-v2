import type { Reminder } from "@app/shared";

// How the app's reminders meet the phone's notification centre: what its permission answer means, how a reminder is
// written as a notification and how a tapped one leads back to its listing.

// 'on': reminders can come. 'off': the person refused. 'ask': not asked yet. 'none': this phone has no reminders (web).
export type ReminderPermission = "on" | "off" | "ask" | "none";

const prefix = "sidequest-reminder:";
// Android shows reminders in their own channel, named in the phone's settings.
export const reminderChannel = "reminders";
// iOS 'provisional': delivered quietly to the notification centre without asking first.
const iosProvisional = 3;

export function reminderPermission(answer: {
  status: string;
  granted: boolean;
  ios?: { status?: number } | null;
}): ReminderPermission {
  if (answer.granted || answer.ios?.status === iosProvisional) return "on";
  return answer.status === "undetermined" ? "ask" : "off";
}

// The app's own notifications, so cancelling them leaves anything else alone.
export function reminderIdentifier(identifier: string): boolean {
  return identifier.startsWith(prefix);
}

// dateTrigger is expo-notifications' SchedulableTriggerInputTypes.DATE, passed in so this file stays free of the native module.
export function reminderRequest<T extends string>(reminder: Reminder, dateTrigger: T) {
  return {
    identifier: `${prefix}${reminder.id}`,
    content: { title: reminder.title, body: reminder.body, data: { listingId: reminder.id } },
    trigger: { type: dateTrigger, date: new Date(reminder.at), channelId: reminderChannel },
  };
}

export function tappedListingId(response: unknown): string | null {
  const data = (response as { notification?: { request?: { content?: { data?: unknown } } } } | null)?.notification
    ?.request?.content?.data;
  const id = (data as { listingId?: unknown } | undefined)?.listingId;
  return typeof id === "string" && id.length > 0 ? id : null;
}
