import { type Listing, sampleListings, sampleNow, sampleTowns, savedGroups } from "@app/shared";
import { savedCard, savedView } from "./saved.logic";

const leeds = sampleTowns().find((t) => t.slug === "leeds") as { lat: number; lng: number };
const jazz = sampleListings().find((l) => l.id === "lds-cellar-room-jazz") as Listing;

test("a saved card has the time, price, distance and reminder line", () => {
  expect(savedCard(jazz, 2, sampleNow, leeds)).toMatchObject({
    title: "Late jazz at the Cellar Room",
    when: "Today, 21:00",
    price: "£8",
    reminder: "Reminder at 19:00",
  });
});

test("an undated saved listing says so and has no reminder", () => {
  const undated = { ...jazz, start: null, end: null, dateConfirmed: false };
  expect(savedCard(undated, 2, sampleNow, leeds)).toMatchObject({ when: "Date not confirmed", reminder: null });
});

test("only groups with something in them get a heading, and the footer follows the hours", () => {
  const view = savedView(savedGroups(sampleListings(), [jazz.id], sampleNow), 0, sampleNow, leeds);
  expect(view.sections.map((s) => s.title)).toEqual(["Tonight"]);
  expect(view.count).toBe("1 saved");
  expect(view.footer).toBe("Reminders come as each one starts.");
});
