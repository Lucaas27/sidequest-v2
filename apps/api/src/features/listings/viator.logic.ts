import {
  Listing,
  type ListingLabel,
  type Mood,
  type UkDateTime,
  type ViatorLocation,
  type ViatorProduct,
} from "@app/shared";

// Viator tag ids (from GET /products/tags) and what they mean for Sidequest.
// A product is outdoor, has a mood or carries a label when any of its tags is listed here.
const outdoorTags = [
  21909, // Outdoor Activities
  10845, // Outdoor Activities
  20231, // Other Outdoor Activities
  12046, // Walking Tours
  11902, // Hiking Tours
  11903, // Nature and Wildlife Tours
  21439, // Nature Walks
];

const moodTags: Record<Mood, number[]> = {
  chilled: [
    21701, // Cruises & Sailing
    11963, // Sunset Cruises
  ],
  lively: [
    21516, // Shows & Performances
    21765, // Shows
    11908, // Theater Shows
    12057, // Night Tours
    21559, // Bar Tours
    10846, // Nightlife Seeker
  ],
  outdoorsy: outdoorTags,
  somethingNew: [
    21074, // Unique Experiences
    21915, // Classes & Workshops
    20212, // Escape Rooms
  ],
  familyFun: [
    11919, // Kid-Friendly
    6216, // Family-friendly
    10844, // Kids Activities
    11917, // Family-friendly Shows
  ],
  cultured: [
    21910, // Art & Culture
    21511, // Culture
    21509, // Arts & Design
    21514, // Museums
    12028, // Cultural Tours
    12029, // Historical Tours
    12031, // Art Tours
    21598, // Art Galleries
    11901, // Museum Tickets & Passes
  ],
  foodDrink: [
    21911, // Food & Drink
    21567, // Food Tours
    20245, // Street Food Tours
    21575, // Wine, Beer & Spirits
    21574, // Wine Tours
    11953, // Beer & Brewery Tours
  ],
};

const labelTags: Partial<Record<ListingLabel, number[]>> = {
  family: moodTags.familyFun,
  adultsOnly: [
    18884, // Adults Only
    11925, // Adults-only Shows
  ],
};

const moodOrder: Mood[] = ["chilled", "lively", "outdoorsy", "somethingNew", "familyFun", "cultured", "foodDrink"];

function hasAny(tags: number[], wanted: number[]): boolean {
  return wanted.some((t) => tags.includes(t));
}

// The largest https picture among all of the product's images, or null.
export function largestPhoto(product: ViatorProduct): string | null {
  let best: { url: string; area: number } | null = null;
  for (const image of product.images) {
    for (const v of image.variants) {
      if (!v.url.startsWith("https://")) continue;
      const area = v.width * v.height;
      if (best === null || area > best.area) best = { url: v.url, area };
    }
  }
  return best?.url ?? null;
}

// 'Frameless, 6 Marble Arch', or just the name when there is no street (or the street is the name).
function placeText(location: ViatorLocation & { name: string }): string {
  const street = location.address?.street?.trim();
  return street && street !== location.name ? `${location.name}, ${street}` : location.name;
}

// One Viator experience as a Sidequest listing, or null when it cannot be shown:
// no start location with coordinates, no https photo, no price in pounds, or anything else Listing refuses.
// Viator experiences have no single date here, so start is null and the listing shows under 'Dates not confirmed'.
export function viatorToListing(
  product: ViatorProduct,
  location: ViatorLocation | undefined,
  { now }: { now: UkDateTime },
): Listing | null {
  if (!location?.center || !location.name?.trim()) return null;
  const photo = largestPhoto(product);
  if (photo === null) return null;
  const price = product.pricing.summary.fromPrice;
  if (product.pricing.currency !== "GBP" || price === undefined) return null;

  const tags = product.tags;
  const named = { ...location, name: location.name.trim() };
  const labels: ListingLabel[] = [];
  if (price === 0) labels.push("free");
  for (const [label, wanted] of Object.entries(labelTags) as [ListingLabel, number[]][]) {
    if (hasAny(tags, wanted)) labels.push(label);
  }

  const result = Listing.safeParse({
    id: `viator-${product.productCode}`,
    source: "viator",
    title: product.title.trim(),
    photo,
    start: null,
    end: null,
    dateConfirmed: false,
    recurring: null,
    priceGBP: price,
    priceFrom: true,
    priceNote: product.pricingInfo?.type === "PER_PERSON" ? "per adult" : null,
    lat: location.center.latitude,
    lng: location.center.longitude,
    venue: named.name,
    area: location.address?.administrativeArea?.trim() || named.name,
    labels,
    moods: moodOrder.filter((m) => hasAny(tags, moodTags[m])),
    outdoor: hasAny(tags, outdoorTags),
    ages: null,
    meetingPoint: placeText(named),
    description: product.description?.trim() || product.title.trim(),
    addedAt: now,
    bookUrl: product.productUrl,
  });
  return result.success ? result.data : null;
}
