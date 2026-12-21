import { sampleListings, sampleNow } from "@app/shared";
import { baseTiles, countText, mapCard, searchKm } from "./map.logic";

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
  });
});

test("an undated listing says its date is to be confirmed", () => {
  if (!lantern) throw new Error("no lantern walk");
  const undated = { ...lantern, start: null, end: null, dateConfirmed: false };
  expect(mapCard(undated, leeds, sampleNow).when).toBe("Date to be confirmed");
});

test("the drawn base is laid in tiles that always cover the map, moving with the town centre", () => {
  const size = { width: 400, height: 700 };
  const centred = baseTiles({ x: 200, y: 350 }, size);
  expect(centred.scale).toBe(1);
  expect(centred.origins).toContainEqual({ x: 0, y: 0 });
  for (const anchor of [
    { x: 200, y: 350 },
    { x: 731, y: -2045 },
    { x: -333, y: 999 },
  ]) {
    const { origins, scale } = baseTiles(anchor, size);
    const w = 400 * scale;
    const h = 800 * scale;
    // Every corner of the map sits inside some tile.
    for (const [cx, cy] of [
      [0, 0],
      [size.width, 0],
      [0, size.height],
      [size.width, size.height],
    ]) {
      expect(
        origins.some((o) => o.x <= (cx ?? 0) && (cx ?? 0) <= o.x + w && o.y <= (cy ?? 0) && (cy ?? 0) <= o.y + h),
      ).toBe(true);
    }
  }
  // Dragging 30 points right moves the tiles 30 points right.
  const moved = baseTiles({ x: 230, y: 350 }, size);
  expect(moved.origins).toContainEqual({ x: 30, y: 0 });
});

test("an area search reaches the corners of the view: half its diagonal in km, rounded up to 0.1", () => {
  const view = { center: leeds, width: 390, height: 480, pxPerKm: 200 };
  // The diagonal is about 618 points, so half of it is about 1.55 km.
  expect(searchKm(view)).toBe(1.6);
  // The server takes 1 to 50 km.
  expect(searchKm({ ...view, width: 100, height: 100 })).toBe(1);
  expect(searchKm({ ...view, pxPerKm: 1 })).toBe(50);
});
