import { distanceKm, distanceText, type LatLng, type Listing, labelText, priceText, whenText } from "@app/shared";
import type { Badge } from "@app/ui/native";

// The words on the Map tab: the count over the card and the card for the chosen pin.

// '12 sidequests in this area' or '1 sidequest in this area'.
export function countText(count: number): string {
  return `${count} ${count === 1 ? "sidequest" : "sidequests"} in this area`;
}

export type MapCard = {
  id: string;
  photo: string | null;
  title: string;
  when: string;
  price: string;
  distance: string;
  labels: Badge[];
};

// The small card under the map for the chosen pin. Distances are measured from the same point as Explore.
export function mapCard(listing: Listing, from: LatLng, now: Date | string): MapCard {
  return {
    id: listing.id,
    photo: listing.photo,
    title: listing.title,
    when: whenText(listing, now) ?? "Date to be confirmed",
    price: priceText(listing),
    distance: distanceText(distanceKm(from, listing)),
    labels: listing.labels.map((label) => ({ text: labelText(label), tone: label === "free" ? "free" : "plain" })),
  };
}

// The drawn town base (design/map.html) is 400 by 800 units. It is scaled to the map's width and repeated
// so it always covers the map, and it moves with the town's centre so it follows a drag like the pins do.
export const baseDrawing = { width: 400, height: 800 };

export function baseTiles(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
): { scale: number; origins: { x: number; y: number }[] } {
  const scale = size.width / baseDrawing.width;
  const w = baseDrawing.width * scale;
  const h = baseDrawing.height * scale;
  if (!(w > 0 && h > 0)) return { scale, origins: [] };
  const mod = (n: number, m: number) => ((n % m) + m) % m;
  const startX = mod(anchor.x - size.width / 2, w) - w;
  const startY = mod(anchor.y - size.height / 2, h) - h;
  const origins: { x: number; y: number }[] = [];
  for (let y = startY; y < size.height; y += h) {
    for (let x = startX; x < size.width; x += w) origins.push({ x, y });
  }
  return { scale, origins };
}
