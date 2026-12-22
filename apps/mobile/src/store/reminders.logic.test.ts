import { reminderIdentifier, reminderPermission, reminderRequest, tappedListingId } from "./reminders.logic";

test("the phone's answer reads as on, off or not asked yet", () => {
  expect(reminderPermission({ status: "granted", granted: true })).toBe("on");
  expect(reminderPermission({ status: "denied", granted: false })).toBe("off");
  expect(reminderPermission({ status: "undetermined", granted: false })).toBe("ask");
  // iPhone's quiet delivery still lets reminders through.
  expect(reminderPermission({ status: "denied", granted: false, ios: { status: 3 } })).toBe("on");
});

test("a reminder becomes a notification at its time that carries the listing id", () => {
  const at = "2031-01-18T17:00:00.000Z";
  expect(reminderRequest({ id: "gig", at, title: "Evening gig", body: "Starts at 19:00" }, "date")).toEqual({
    identifier: "sidequest-reminder:gig",
    content: { title: "Evening gig", body: "Starts at 19:00", data: { listingId: "gig" } },
    trigger: { type: "date", date: new Date(at), channelId: "reminders" },
  });
  expect(reminderIdentifier("sidequest-reminder:gig")).toBe(true);
  expect(reminderIdentifier("someone-else")).toBe(false);
});

test("a tapped notification gives its listing id, and anything else gives none", () => {
  const tapped = (data: unknown) => ({ notification: { request: { content: { data } } } });
  expect(tappedListingId(tapped({ listingId: "gig" }))).toBe("gig");
  expect(tappedListingId(tapped({ listingId: 4 }))).toBeNull();
  expect(tappedListingId(tapped(undefined))).toBeNull();
  expect(tappedListingId(null)).toBeNull();
});
