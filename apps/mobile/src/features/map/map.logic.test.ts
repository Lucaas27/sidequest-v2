import {
  cameraForView,
  type Listing,
  type MapCamera,
  maxMapZoom,
  pxPerKmAt,
  sampleListings,
  sampleNow,
} from "@app/shared";
import {
  buttonsBottom,
  clearFrame,
  countText,
  groupLabel,
  hiddenLabel,
  inClearView,
  mapCard,
  mapWaitMs,
  middleOfEdges,
  nextStreets,
  nextZoom,
  sameCamera,
  searchKm,
  spotList,
  stepText,
} from "./map.logic";

const leeds = { lat: 53.7997, lng: -1.5492 };
const lantern = sampleListings().find((l) => l.id === "lds-ghosts-lantern-walk");

test("counts the sidequests in the area, with one in the singular", () => {
  expect(countText(12)).toBe("12 sidequests in this area");
  expect(countText(1)).toBe("1 sidequest in this area");
  expect(countText(0)).toBe("0 sidequests in this area");
});

test("the card under the map reads like the mockup", () => {
  if (!lantern) throw new Error("no lantern walk");
  expect(mapCard(lantern, leeds, sampleNow)).toEqual({
    id: "lds-ghosts-lantern-walk",
    photo: lantern.photo,
    title: "Ghosts of Old Leeds lantern walk",
    when: "Today, 19:30",
    price: "£14",
    distance: "0.9 km",
    labels: [{ text: "Adults only", tone: "plain" }],
    note: null,
  });
});

test("the card of an approximate place says so, and where the meeting point is", () => {
  if (!lantern) throw new Error("no lantern walk");
  const card = mapCard({ ...lantern, approxPlace: true }, leeds, sampleNow);
  expect(card.note).toBe("Approximate place. The meeting point is on the booking page.");
  expect(card.distance).toBe("about 0.9 km");
  expect(mapCard({ ...lantern, approxPlace: false }, leeds, sampleNow).note).toBeNull();
});

test("an undated listing says its date is to be confirmed", () => {
  if (!lantern) throw new Error("no lantern walk");
  const undated = { ...lantern, start: null, end: null, dateConfirmed: false };
  expect(mapCard(undated, leeds, sampleNow).when).toBe("Date to be confirmed");
});

test("an area search reaches the corners of the view: half its diagonal in km, rounded up to 0.1", () => {
  const view = { center: leeds, width: 390, height: 480, pxPerKm: 200 };
  // The diagonal is about 618 points, so half of it is about 1.55 km.
  expect(searchKm(view)).toBe(1.6);
  // The server takes 1 to 50 km.
  expect(searchKm({ ...view, width: 100, height: 100 })).toBe(1);
  expect(searchKm({ ...view, pxPerKm: 1 })).toBe(50);
});

test("two camera places are the same when the map would look the same, at any zoom", () => {
  for (const zoom of [8, 13.2, maxMapZoom]) {
    const camera = { center: leeds, zoom };
    // How many degrees north one point on screen is here.
    const point = 1 / pxPerKmAt(zoom, leeds.lat) / 111.2;
    const north = (points: number) => ({ center: { ...leeds, lat: leeds.lat + points * point }, zoom });
    expect(sameCamera(camera, north(0.4))).toBe(true);
    expect(sameCamera(camera, north(3))).toBe(false);
    expect(sameCamera(camera, { ...camera, zoom: zoom + 0.001 })).toBe(true);
    expect(sameCamera(camera, { ...camera, zoom: zoom - 0.05 })).toBe(false);
  }
});

test("a zoom step is 1, shortened to end on the limit, and null when there is nowhere left to go", () => {
  const limits = { min: 7.5, max: 18 };
  expect(nextZoom("in", 13, limits)).toBe(14);
  expect(nextZoom("out", 13, limits)).toBe(12);
  expect(nextZoom("in", 17.4, limits)).toBe(18);
  expect(nextZoom("out", 8, limits)).toBe(7.5);
  expect(nextZoom("in", 18, limits)).toBeNull();
  expect(nextZoom("out", 7.5, limits)).toBeNull();
  // The map rounds a little when it comes to rest, on either side of the limit.
  expect(nextZoom("in", 17.9999, limits)).toBeNull();
  expect(nextZoom("out", 7.4999, limits)).toBeNull();
});

test("a screen reader hears what the step did, then where the map is", () => {
  expect(stepText("west", true, "Holbeck")).toBe("Moved west. Holbeck");
  expect(stepText("in", true, "Holbeck")).toBe("Zoomed in. Holbeck");
  expect(stepText("out", true, "Holbeck")).toBe("Zoomed out. Holbeck");
  expect(stepText("in", false, "Holbeck")).toBe("Can’t zoom in any further. Holbeck");
  expect(stepText("out", false, "Holbeck")).toBe("Can’t zoom out any further. Holbeck");
});

test("the streets get 10 seconds to arrive", () => {
  expect(mapWaitMs).toBe(10_000);
});

test.each([
  // Streets that arrive always count, even after the message came.
  ["waiting", "arrived", "shown"],
  ["shown", "arrived", "shown"],
  ["failed", "arrived", "shown"],
  // Only a map that is still waiting can fail, so streets on screen never give way to the message.
  ["waiting", "timeUp", "failed"],
  ["shown", "timeUp", "shown"],
  ["failed", "timeUp", "failed"],
  ["waiting", "cannotDraw", "failed"],
  ["shown", "cannotDraw", "shown"],
  ["failed", "cannotDraw", "failed"],
  ["waiting", "tryAgain", "waiting"],
  ["shown", "tryAgain", "waiting"],
  ["failed", "tryAgain", "waiting"],
] as const)("streets that are %s, then %s, are %s", (from, event, to) => {
  expect(nextStreets(from, event)).toBe(to);
});

describe("the list for one spot", () => {
  const byId = (id: string) => sampleListings().find((l) => l.id === id) as Listing;
  const jazz = byId("lds-cellar-room-jazz");
  const walk = byId("lds-ghosts-lantern-walk");
  const tour: Listing = { ...jazz, id: "tour", title: "A tour", priceGBP: 12, priceFrom: true, start: null, end: null };
  const free: Listing = { ...jazz, id: "free", title: "A free night", priceGBP: 0, priceNote: "Free entry" };

  test("says how many are there, and each one's title, time, venue and price", () => {
    expect(spotList([walk, jazz, tour], ["tour", jazz.id, walk.id], sampleNow)).toEqual({
      title: "3 sidequests in this spot",
      rows: [
        { id: walk.id, title: walk.title, detail: `Today, 19:30 · ${walk.venue}`, price: "£14", approximate: false },
        { id: jazz.id, title: jazz.title, detail: "Today, 21:00 · The Cellar Room", price: "£8", approximate: false },
        {
          id: "tour",
          title: "A tour",
          detail: "Date to be confirmed · The Cellar Room",
          price: "From £12",
          approximate: false,
        },
      ],
    });
  });

  test("uses the short price of a pin", () => {
    expect(spotList([jazz, free], ["free", jazz.id], sampleNow)?.rows.map((row) => row.price)).toEqual(["£8", "Free"]);
  });

  test("marks only the approximate places", () => {
    const rows = spotList([jazz, { ...tour, approxPlace: true }], ["tour", jazz.id], sampleNow)?.rows;
    expect(rows?.map((row) => [row.id, row.approximate])).toEqual([
      [jazz.id, false],
      ["tour", true],
    ]);
  });

  test("leaves out what is no longer shown, and there is no list for fewer than two", () => {
    expect(spotList([walk, jazz], [walk.id, jazz.id, "gone"], sampleNow)?.title).toBe("2 sidequests in this spot");
    expect(spotList([walk, jazz], [walk.id, "gone"], sampleNow)).toBeNull();
    expect(spotList([walk, jazz], [], sampleNow)).toBeNull();
  });
});

test("a screen reader hears how many sidequests a round pin stands for", () => {
  expect(groupLabel(3)).toBe("3 sidequests close together");
  expect(hiddenLabel(1)).toBe("1 more sidequest here");
  expect(hiddenLabel(2)).toBe("2 more sidequests here");
});

test("the middle of some places is halfway between their outer edges, however many stand on one side", () => {
  const middle = middleOfEdges([leeds, leeds, { lat: leeds.lat + 0.003, lng: leeds.lng - 0.006 }]);
  expect(middle.lat).toBeCloseTo(leeds.lat + 0.0015, 9);
  expect(middle.lng).toBeCloseTo(leeds.lng - 0.003, 9);
});

describe("the part of the map that nothing covers", () => {
  const layout = { width: 390, height: 800, top: 150, bottom: 300, credit: 24 };

  test("ends under the top bar and above the buttons, which stand on the credit and the card", () => {
    expect(buttonsBottom(layout)).toBe(332);
    // The buttons are 48 tall.
    expect(clearFrame(layout)).toEqual({ width: 390, height: 800, top: 150, bottom: 380 });
    expect(clearFrame({ ...layout, credit: 48 }).bottom).toBe(404);
  });

  // The camera that shows Leeds at a point on this screen.
  const showing = (x: number, y: number, zoom = 14): MapCamera => {
    const { center } = cameraForView(leeds, zoom, { width: 390, height: 800, top: 2 * (y - 400), bottom: 0 });
    return { center: { lat: center.lat, lng: center.lng - ((x - 195) * 360) / (512 * 2 ** zoom) }, zoom };
  };

  // A round pin of 44 reaches 22 to every side of its spot. The clear part goes from 150 to 420.
  test.each([
    ["in the middle", 195, 285, true],
    ["just under the top bar", 195, 173, true],
    ["partly behind the top bar", 195, 171, false],
    ["just above the buttons", 195, 397, true],
    ["partly behind the buttons", 195, 399, false],
    ["behind the card", 195, 600, false],
    ["just inside the left edge", 23, 285, true],
    ["partly past the left edge", 21, 285, false],
    ["just inside the right edge", 367, 285, true],
    ["partly past the right edge", 369, 285, false],
  ])("a round pin %s", (_where, x, y, clear) => {
    for (const zoom of [10, 14, maxMapZoom]) {
      expect(inClearView(leeds, 44, showing(x, y, zoom), layout)).toBe(clear);
    }
  });

  test("a wider round pin needs more room", () => {
    expect(inClearView(leeds, 60, showing(195, 397), layout)).toBe(false);
  });
});
