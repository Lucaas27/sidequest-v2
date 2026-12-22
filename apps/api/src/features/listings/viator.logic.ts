import {
  distanceKm,
  type LatLng,
  Listing,
  type ListingLabel,
  type Mood,
  nearestTown,
  type Recurring,
  type Town,
  toUkDateTime,
  type UkDateTime,
  ukDateTimeFromWallClock,
  ukTowns,
  type ViatorItinerary,
  type ViatorLocation,
  type ViatorProduct,
  type ViatorSchedule,
  type ViatorWeekday,
  type Weekday,
} from "@app/shared";

// Viator destination id for each town in ukTowns (ids from GET /destinations, checked 2026-12-21).
// A town Viator has no destination for uses a close-by one; Hull and Stoke-on-Trent have none near.
export const viatorDestinations: Record<string, string> = {
  london: "737",
  manchester: "4056",
  leeds: "26342",
  birmingham: "22776",
  glasgow: "740",
  bristol: "4293",
  edinburgh: "739",
  liverpool: "940",
  sheffield: "32777",
  cardiff: "5158",
  belfast: "738",
  newcastle: "23189", // Newcastle-upon-Tyne
  nottingham: "32685",
  leicester: "25957",
  coventry: "23891",
  bradford: "26342", // Leeds
  wolverhampton: "22776", // Birmingham
  plymouth: "4332",
  southampton: "22563",
  portsmouth: "22390",
  reading: "22321", // Windsor & Eton
  derby: "32685", // Nottingham
  brighton: "24027",
  aberdeen: "26304",
  swansea: "22135",
  "milton-keynes": "50656",
  sunderland: "23189", // Newcastle-upon-Tyne
  norwich: "25031",
  york: "5446",
  oxford: "5537",
  cambridge: "22327",
  exeter: "28613", // Devon, centred on Exeter
  dundee: "33093",
};

// The Viator destination to search for a point: the one for its nearest town, or null when that town has none.
export function viatorDestinationFor(point: LatLng, towns: readonly Town[] = ukTowns()): string | null {
  const town = nearestTown(point, towns);
  return (town && viatorDestinations[town.slug]) ?? null;
}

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

// Viator takes at most 500 places in one call: 30 products with a start and 15 stops each stay under it.
const stopsToRead = 15;

// The references of the places a tour stops at, in order. Places it only drives past are left out.
export function viatorStopRefs(itinerary: ViatorItinerary | undefined): string[] {
  if (!itinerary) return [];
  const items = [...(itinerary.itineraryItems ?? []), ...(itinerary.days ?? []).flatMap((d) => d.items ?? [])];
  const refs = [
    ...items.filter((i) => !i.passByWithoutStopping).map((i) => i.pointOfInterestLocation?.location.ref),
    itinerary.activityInfo?.location?.ref,
    ...(itinerary.pointsOfInterest ?? []).map((p) => p.ref),
    ...(itinerary.routes ?? []).flatMap((r) => r.stops ?? []).map((s) => s.stopLocation?.ref),
  ];
  return [...new Set(refs.filter((ref) => ref !== undefined))].slice(0, stopsToRead);
}

// Marks a place that is a postcode's position rather than one of Viator's own places.
export const postcodeProvider = "POSTCODE";
const postcodePattern = /\b([A-Z]{1,2}\d[A-Z\d]?) ?(\d[A-Z]{2})\b/i;

// The UK postcode in what the supplier wrote about the meeting point, as 'BS1 1EE'.
export function startPostcode(product: ViatorProduct): string | undefined {
  const found = postcodePattern.exec(product.logistics?.start?.[0]?.description ?? "");
  return found ? `${found[1]} ${found[2]}`.toUpperCase() : undefined;
}

// Names that say too little to be a stop: 'Visits Yorkshire' could be anywhere. Towns come from ukTowns.
const vaguePlaces = new Set(
  [
    ...ukTowns().map((t) => t.name),
    ...["United Kingdom", "Great Britain", "England", "Scotland", "Wales", "Northern Ireland"],
    ...["Yorkshire", "North Yorkshire", "West Yorkshire", "South Yorkshire", "East Riding of Yorkshire"],
    ...["Greater London", "Greater Manchester", "Merseyside", "Lancashire", "Cheshire", "Cumbria", "Derbyshire"],
    ...["Somerset", "Gloucestershire", "Wiltshire", "Devon", "Cornwall", "Kent", "Surrey", "Sussex", "Essex"],
    ...["Norfolk", "Suffolk", "Cambridgeshire", "Oxfordshire", "The Cotswolds", "Cotswolds", "Scottish Highlands"],
  ].map((name) => name.toLowerCase()),
);

// A stop further than this from the town says little about where the tour starts, for example Stonehenge from London.
const stopNearTownKm = 25;

// The first stop with coordinates near the town and a name that says where it is, to stand in for a meeting point that has none.
export function viatorStop(
  product: ViatorProduct,
  places: ReadonlyMap<string, ViatorLocation>,
  town: LatLng,
): ViatorLocation | undefined {
  return viatorStopRefs(product.itinerary)
    .map((ref) => places.get(ref))
    .find(
      (p) =>
        p?.center &&
        p.name?.trim() &&
        !vaguePlaces.has(p.name.trim().toLowerCase()) &&
        distanceKm(town, { lat: p.center.latitude, lng: p.center.longitude }) <= stopNearTownKm,
    );
}

const day = 86_400_000;
// Only a start within this many days of now is shown; anything later stays under 'Dates not confirmed'.
const daysAhead = 14;

// Viator's weekdays in the order Date.getUTCDay() counts them (Sunday first), with Sidequest's names.
const weekdayNames: [ViatorWeekday, Weekday][] = [
  ["SUNDAY", "sun"],
  ["MONDAY", "mon"],
  ["TUESDAY", "tue"],
  ["WEDNESDAY", "wed"],
  ["THURSDAY", "thu"],
  ["FRIDAY", "fri"],
  ["SATURDAY", "sat"],
];

// The calendar date 'YYYY-MM-DD' that is `days` after another one, and its weekday.
function dateAfter(date: string, days: number): { date: string; weekday: (typeof weekdayNames)[number] } {
  const d = new Date(Date.parse(`${date}T00:00:00Z`) + days * day);
  return { date: d.toISOString().slice(0, 10), weekday: weekdayNames[d.getUTCDay()] ?? ["SUNDAY", "sun"] };
}

export type NextStart = { start: UkDateTime; recurring: Recurring | null };

// The first time a product starts after now and within 14 days, in UK time, or null when there is none.
// Dates Viator marks unavailable (sold out) are skipped. Products that are open all day rather than starting at
// set times have no start. recurring is set when every start in those 14 days falls on one weekday.
export function nextStart(schedule: ViatorSchedule, now: UkDateTime | Date): NextStart | null {
  const nowMs = typeof now === "string" ? Date.parse(now) : now.getTime();
  const latest = nowMs + daysAhead * day;
  const today = toUkDateTime(new Date(nowMs)).slice(0, 10);

  let best: { start: UkDateTime; ms: number; time: string } | null = null;
  const runsOn = new Set<Weekday>();
  for (let i = 0; i <= daysAhead; i += 1) {
    const { date, weekday } = dateAfter(today, i);
    for (const item of schedule.bookableItems) {
      for (const season of item.seasons) {
        if (date < season.startDate || (season.endDate !== undefined && date > season.endDate)) continue;
        for (const record of season.pricingRecords) {
          if (!record.daysOfWeek.includes(weekday[0])) continue;
          for (const entry of record.timedEntries) {
            const start = ukDateTimeFromWallClock(`${date}T${entry.startTime}`);
            if (start === null) continue;
            const ms = Date.parse(start);
            if (ms <= nowMs || ms > latest) continue;
            runsOn.add(weekday[1]);
            const unavailable = [...record.unavailableDates, ...entry.unavailableDates].some((u) => u.date === date);
            if (!unavailable && (best === null || ms < best.ms)) best = { start, ms, time: entry.startTime };
          }
        }
      }
    }
  }
  if (best === null) return null;
  const [only] = runsOn;
  const recurring: Recurring | null =
    runsOn.size === 1 && only !== undefined ? { every: "week", day: only, time: best.time } : null;
  return { start: best.start, recurring };
}

// When a product with a fixed length ends, or null when its length varies or is not given.
function endAfter(product: ViatorProduct, start: UkDateTime): UkDateTime | null {
  const minutes = product.duration?.fixedDurationInMinutes;
  return minutes === undefined ? null : toUkDateTime(new Date(Date.parse(start) + minutes * 60_000));
}

// One Viator experience as a Sidequest listing, or null when it cannot be shown:
// no start location or stop with coordinates, no https photo, no price in pounds, or anything else Listing refuses.
// With a schedule that has a start in the next 14 days (see nextStart) the listing gets that start, an end from
// its fixed length and a weekly repeat when it runs on one weekday. Without one, start is null and the listing
// shows under 'Dates not confirmed'.
// Most meeting points are Google places, which Viator sends without coordinates. The listing is then placed at `stop`,
// the postcode in the meeting point's words or one of the tour's stops, and marked approxPlace so nothing calls that
// the meeting point.
export function viatorToListing(
  product: ViatorProduct,
  start: ViatorLocation | undefined,
  {
    now,
    schedule,
    stop,
  }: { now: UkDateTime; schedule?: ViatorSchedule | undefined; stop?: ViatorLocation | undefined },
): Listing | null {
  const approxPlace = !(start?.center && start.name?.trim());
  const location = approxPlace ? stop : start;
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

  const next = schedule?.productCode === product.productCode ? nextStart(schedule, now) : null;

  const result = Listing.safeParse({
    id: `viator-${product.productCode}`,
    source: "viator",
    title: product.title.trim(),
    photo,
    start: next?.start ?? null,
    end: next ? endAfter(product, next.start) : null,
    dateConfirmed: next !== null,
    recurring: next?.recurring ?? null,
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
    meetingPoint: approxPlace
      ? `${named.provider === postcodeProvider ? "Near" : "Visits"} ${named.name}`
      : placeText(named),
    ...(approxPlace ? { approxPlace } : {}),
    description: product.description?.trim() || product.title.trim(),
    addedAt: now,
    bookUrl: product.productUrl,
  });
  return result.success ? result.data : null;
}
