import {
  distanceKm,
  distanceText,
  type LatLng,
  type Listing,
  priceText,
  reminderText,
  type SavedGroups,
  startsInText,
  whenText,
} from "@app/shared";

// The words on the Saved tab, worked out from the grouped saved listings. Wording follows design/saved.html.

export type SavedCard = {
  id: string;
  title: string;
  photo: string;
  when: string;
  price: string;
  distance: string;
  // 'Reminder at 19:00', or null when there is nothing left to remind about.
  reminder: string | null;
};

export type SavedView = {
  // '5 saved', and the full line under the heading.
  count: string;
  countLine: string;
  soon: { id: string; label: string; title: string; detail: string } | null;
  sections: { title: string; cards: SavedCard[] }[];
  footer: string;
};

function hoursText(hours: number): string {
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

export function savedCard(listing: Listing, hours: number, now: Date | string, from: LatLng): SavedCard {
  return {
    id: listing.id,
    title: listing.title,
    photo: listing.photo,
    when: whenText(listing, now) ?? "Date not confirmed",
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing), listing),
    reminder: reminderText(listing, hours, now),
  };
}

export function savedView(groups: SavedGroups, hours: number, now: Date | string, from: LatLng): SavedView {
  const soon = groups.startsSoon;
  const card = (l: Listing) => savedCard(l, hours, now, from);
  const sections = [
    { title: "Tonight", cards: groups.tonight.map(card) },
    { title: "This weekend", cards: groups.weekend.map(card) },
    { title: "Later", cards: groups.later.map(card) },
  ].filter((s) => s.cards.length > 0);
  return {
    count: `${groups.count} saved`,
    countLine: `${groups.count} saved · we’ll remind you before each one starts`,
    soon: soon
      ? {
          id: soon.id,
          label: startsInText(soon, now),
          title: soon.title,
          // 'Today, 19:30 · Meets outside Leeds Minster · 1.2 km'
          detail: [whenText(soon, now), soon.meetingPoint ?? soon.venue, distanceText(distanceKm(from, soon), soon)]
            .filter(Boolean)
            .join(" · "),
        }
      : null,
    sections,
    footer: hours === 0 ? "Reminders come as each one starts." : `Reminders come ${hoursText(hours)} before.`,
  };
}
