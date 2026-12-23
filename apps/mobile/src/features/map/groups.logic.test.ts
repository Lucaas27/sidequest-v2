import { type LatLng, type MapFrame, maxMapZoom, worldPoint } from "@app/shared";
import {
  areaSize,
  type GroupPin,
  groupPins,
  hangsBelow,
  type Mark,
  pinSize,
  pinTip,
  roundPinSize,
  zoomToSeparate,
} from "./groups.logic";

const leeds = { lat: 53.7997, lng: -1.5492 };
const zoom = 14;

// The place a number of screen points right of and below Leeds at the test's zoom.
function spot(x: number, y: number): LatLng {
  const world = 512 * 2 ** zoom;
  const north = Math.asinh(Math.tan((leeds.lat * Math.PI) / 180)) - (y * 2 * Math.PI) / world;
  return { lat: (Math.atan(Math.sinh(north)) * 180) / Math.PI, lng: leeds.lng + (x * 360) / world };
}
const pin = (id: string, x: number, y: number, text = "£8"): GroupPin => ({
  id,
  ...spot(x, y),
  text,
  approximate: false,
});
// The same for an approximate place.
const about = (...pinAt: Parameters<typeof pin>): GroupPin => ({ ...pin(...pinAt), approximate: true });

// Where a mark's spot is, in screen points from Leeds.
function pointOf(mark: LatLng) {
  const from = worldPoint(leeds, zoom);
  const to = worldPoint(mark, zoom);
  return { x: to.x - from.x, y: to.y - from.y };
}
const idsOf = (marks: Mark[]) => marks.map((mark) => mark.ids);

// The same scattered pins on every run.
function scatter(count: number, width: number, height: number): GroupPin[] {
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const texts = ["Free", "£8", "£14.50", "From £12"];
  return Array.from({ length: count }, (_, i) =>
    pin(`p${i}`, next() * width, next() * height, texts[i % texts.length]),
  );
}

describe("the size of a pin", () => {
  const exact = (text: string) => ({ text, approximate: false });
  const approximate = (text: string) => ({ text, approximate: true });

  test("a pill is at least 44 wide and 32 tall, or 40 tall when chosen", () => {
    expect(pinSize(exact("£8"), false, 1)).toEqual({ width: 44, height: 32 });
    expect(pinSize(exact("£8"), true, 1).height).toBe(40);
  });

  test("a pill grows with its words, when it is chosen and with large text", () => {
    const usual = pinSize(exact("From £12"), false, 1);
    expect(usual.width).toBeGreaterThan(pinSize(exact("£14.50"), false, 1).width);
    expect(pinSize(exact("From £12"), true, 1).width).toBeGreaterThan(usual.width);
    expect(pinSize(exact("From £12"), false, 2).width).toBeGreaterThan(usual.width);
    expect(pinSize(exact("From £12"), false, 2).height).toBeGreaterThan(usual.height);
  });

  test("an approximate pill has a 2 point edge, and the usual one when chosen", () => {
    const text = "From £12.50";
    for (const scale of [1, 3]) {
      const usual = pinSize(exact(text), false, scale);
      expect(pinSize(approximate(text), false, scale).width).toBeCloseTo(usual.width + 2, 9);
      expect(pinSize(approximate(text), true, scale)).toEqual(pinSize(exact(text), true, scale));
    }
    // The least height has room for either edge. Large text needs the edge on top of its own height.
    expect(pinSize(approximate(text), false, 1).height).toBe(32);
    expect(pinSize(approximate(text), false, 3).height).toBeCloseTo(pinSize(exact(text), false, 3).height + 2, 9);
  });

  test("the circle around an approximate place is 128, and wider only when its chosen pill needs the room", () => {
    for (const text of ["£8", "From £16"]) expect(areaSize(text, 1)).toBe(128);
    for (const [text, scale] of [
      ["From £16", 2],
      ["From £12.50", 3],
    ] as const) {
      expect(areaSize(text, scale)).toBe(pinSize(approximate(text), true, scale).width + 16);
      expect(areaSize(text, scale)).toBeGreaterThan(128);
    }
  });

  test("a round pin is 44, and larger only when large text needs it", () => {
    for (const label of ["2", "12", "+9", "300"]) expect(roundPinSize(label, 1)).toBe(44);
    expect(roundPinSize("2", 1.3)).toBe(44);
    expect(roundPinSize("12", 3)).toBeGreaterThan(44);
  });
});

describe("which pins join", () => {
  test("pins with room between them stay apart, each on its own spot", () => {
    const pins = [pin("a", 0, 0), pin("b", 45, 0), pin("c", 0, 33)];
    expect(groupPins(pins, [], zoom, 1)).toEqual(
      pins.map(({ id, lat, lng }) => ({ ids: [id], lat, lng, chosen: false, place: "pill" })),
    );
  });

  test("no pins give no marks", () => {
    expect(groupPins([], ["a"], zoom, 1)).toEqual([]);
  });

  test("two pins that cover each other become a round pin halfway between them", () => {
    const [mark, ...rest] = groupPins([pin("a", 0, 0), pin("b", 40, 10)], [], zoom, 1);
    expect(rest).toEqual([]);
    expect(mark).toMatchObject({ ids: ["a", "b"], chosen: false, place: "round" });
    expect(pointOf(mark as Mark).x).toBeCloseTo(20, 3);
    expect(pointOf(mark as Mark).y).toBeCloseTo(5, 3);
  });

  test("the rounded ends of two pills may pass each other", () => {
    // Their boxes overlap by 3 points each way, but only at the corners, where nothing is drawn.
    expect(groupPins([pin("a", 0, 0), pin("b", 41, 29)], [], zoom, 1)).toHaveLength(2);
  });

  test("longer words need more room", () => {
    const at = (text: string) => groupPins([pin("a", 0, 0, text), pin("b", 60, 0, text)], [], zoom, 1);
    expect(at("£8")).toHaveLength(2);
    expect(at("From £12")).toHaveLength(1);
  });

  test("in a chain of three the closest two join, and the third joins only if it overlaps their round pin", () => {
    // The round pin of a and b stands at 10, and reaches to 32.
    const chain = (c: number) => idsOf(groupPins([pin("a", 0, 0), pin("b", 20, 0), pin("c", c, 0)], [], zoom, 1));
    expect(chain(73)).toEqual([["a", "b"], ["c"]]);
    expect(chain(45)).toEqual([["a", "b", "c"]]);
  });

  test("a pill stands above its spot by its tip, and the tip itself covers nothing", () => {
    // a and b share a round pin that reaches 22 above and below its spot. A pill of 32 stands 6 above its own spot.
    expect(pinTip).toBe(6);
    const beside = (y: number) => idsOf(groupPins([pin("a", 0, 0), pin("b", 0, 0), pin("c", 0, y)], [], zoom, 1));
    expect(beside(59)).toEqual([["a", "b", "c"]]);
    expect(beside(61)).toEqual([["a", "b"], ["c"]]);
    // Above the round pin only the tip of c reaches into it.
    expect(beside(-17)).toEqual([["a", "b"], ["c"]]);
    expect(beside(-15)).toEqual([["a", "b", "c"]]);
  });

  test("a round pin stands on the average of all its members", () => {
    const [mark] = groupPins([pin("a", 0, 0), pin("b", 0, 0), pin("c", 30, 0)], [], zoom, 1);
    expect(mark?.ids).toEqual(["a", "b", "c"]);
    expect(pointOf(mark as Mark).x).toBeCloseTo(10, 3);
  });

  test("pins at the same spot join at every zoom, and stay exactly there", () => {
    const pins = ["a", "b", "c"].map((id) => ({ id, ...leeds, text: "£8", approximate: false }));
    for (const z of [8, zoom, maxMapZoom]) {
      expect(groupPins(pins, [], z, 1)).toEqual([{ ids: ["a", "b", "c"], ...leeds, chosen: false, place: "round" }]);
    }
  });

  test("an approximate pill is centred on its spot, and is still a pill", () => {
    // a and b share a round pin that reaches 22 above and below its spot, and a centred pill reaches 16.
    const beside = (y: number) => groupPins([pin("a", 0, 0), pin("b", 0, 0), about("c", 0, y)], [], zoom, 1);
    for (const y of [-39, 39]) {
      expect(idsOf(beside(y))).toEqual([["a", "b"], ["c"]]);
      expect(beside(y)[1]).toEqual({ ids: ["c"], ...spot(0, y), chosen: false, place: "pill" });
    }
    for (const y of [-37, 37]) expect(idsOf(beside(y))).toEqual([["a", "b", "c"]]);
  });

  test("exact and approximate pins at one address join at every zoom and text size", () => {
    const pins = [pin("a", 0, 0), about("b", 0, 0)];
    for (const list of [pins, [...pins].reverse(), [...pins, about("c", 0, 0)]]) {
      for (const z of [8, zoom, maxMapZoom]) {
        for (const scale of [1, 3]) {
          expect(groupPins(list, [], z, scale)).toEqual([
            { ids: list.map((p) => p.id), ...spot(0, 0), chosen: false, place: "round" },
          ]);
        }
      }
    }
  });

  test("zooming in pulls pins apart", () => {
    const pins = [pin("a", 0, 0), pin("b", 30, 0)];
    expect(groupPins(pins, [], zoom, 1)).toHaveLength(1);
    expect(groupPins(pins, [], zoom + 1, 1)).toHaveLength(2);
  });

  test("large text makes pins cover each other sooner", () => {
    const pins = [pin("a", 0, 0, "£14"), pin("b", 60, 0, "£14")];
    expect(groupPins(pins, [], zoom, 1)).toHaveLength(2);
    expect(groupPins(pins, [], zoom, 2)).toHaveLength(1);
  });

  test("the order of the pins changes the order of the marks, never the groups", () => {
    // Evenly spaced pins are all equally close, so only a fixed rule keeps the groups the same.
    const pins = [...scatter(60, 390, 480), ...[0, 1, 2, 3, 4].map((i) => pin(`row${i}`, i * 40, 600))];
    const groups = (list: GroupPin[]) =>
      groupPins(list, ["p3"], zoom, 1)
        .map((mark) => ({ ...mark, ids: [...mark.ids].sort() }))
        .sort((a, b) => ((a.ids[0] as string) < (b.ids[0] as string) ? -1 : 1));
    expect(groups([...pins].reverse())).toEqual(groups(pins));
  });

  test("marks and their members come in the order the pins were given", () => {
    const pins = [pin("z", 200, 0), pin("m", 0, 0), pin("b", 200, 5), pin("a", 100, 0)];
    expect(idsOf(groupPins(pins, [], zoom, 1))).toEqual([["z", "b"], ["m"], ["a"]]);
  });
});

describe("the chosen pin", () => {
  test("stays a pill on its own spot among close pins, which still join each other", () => {
    // b and c are partly covered by a, but their middles are not.
    const pins = [pin("b", 40, 0), pin("a", 0, 0), pin("c", 44, 0)];
    const marks = groupPins(pins, ["a"], zoom, 1);
    expect(idsOf(marks)).toEqual([["b", "c"], ["a"]]);
    expect(marks[1]).toEqual({ ids: ["a"], ...spot(0, 0), chosen: true, place: "pill" });
    expect(marks[0]).toMatchObject({ chosen: false, place: "round" });
  });

  test("leaves a partly covered neighbour as it is", () => {
    const marks = groupPins([pin("a", 0, 0), pin("b", 36, 0)], ["a"], zoom, 1);
    expect(marks.map((mark) => mark.place)).toEqual(["pill", "pill"]);
    expect(marks[1]).toMatchObject({ ids: ["b"], ...spot(36, 0) });
  });

  test("several chosen pins are one round pin that nothing joins", () => {
    const pins = [pin("a", 0, 0), pin("b", 36, 0), pin("c", 0, 0)];
    expect(groupPins(pins, ["c", "a"], zoom, 1)).toEqual([
      { ids: ["a", "c"], ...spot(0, 0), chosen: true, place: "round" },
      { ids: ["b"], ...spot(36, 0), chosen: false, place: "pill" },
    ]);
  });

  test("a chosen id that is not on the map is ignored", () => {
    expect(groupPins([pin("a", 0, 0)], ["gone"], zoom, 1)).toMatchObject([{ ids: ["a"], chosen: false }]);
    expect(groupPins([pin("a", 0, 0)], ["gone", "a"], zoom, 1)).toMatchObject([{ place: "pill", chosen: true }]);
  });
});

describe("what the chosen pin hides", () => {
  test("a single hidden pin hangs just below, from the chosen pin's spot", () => {
    expect(groupPins([pin("a", 0, 0), pin("b", 5, 3)], ["a"], zoom, 1)).toEqual([
      { ids: ["a"], ...spot(0, 0), chosen: true, place: "pill" },
      { ids: ["b"], ...spot(0, 0), chosen: false, place: "under" },
    ]);
  });

  test("a round pin at the chosen pin's address hangs below it, also with its spot up to a tip away", () => {
    const at = (y: number, scale = 1) =>
      groupPins([pin("a", 0, 0), pin("b", 0, y), pin("c", 0, y)], ["a"], zoom, scale);
    for (const scale of [1, 1.3, 3]) {
      for (const y of [0, pinTip - 0.1]) {
        expect(at(y, scale)).toEqual([
          { ids: ["a"], ...spot(0, 0), chosen: true, place: "pill" },
          { ids: ["b", "c"], ...spot(0, 0), chosen: false, place: "under" },
        ]);
      }
    }
    expect(at(pinTip + 0.1)[1]).toMatchObject({ ids: ["b", "c"], place: "round" });
  });

  test("with large text, a pill at the address of several chosen pins hangs below them too", () => {
    const pins = ["a", "b", "c"].map((id) => pin(id, 0, 0));
    expect(groupPins(pins, ["a", "b"], zoom, 2.5)[1]).toMatchObject({ ids: ["c"], place: "under" });
  });

  test("hidden groups and pins go into one mark", () => {
    // b and c join. d stands apart from them, under the other end of the long chosen pill.
    const pins = [pin("b", -36, 0), pin("a", 0, 0, "From £12.50"), pin("c", -34, 0), pin("d", 36, 0)];
    const marks = groupPins(pins, ["a"], zoom, 1);
    expect(idsOf(marks)).toEqual([["b", "c", "d"], ["a"]]);
    expect(marks[0]).toMatchObject({ ...spot(0, 0), place: "under" });
  });

  test("a mark that the hanging pin would cover joins it, and it keeps its place", () => {
    const pins = [pin("a", 0, 0), pin("b", 0, 0), pin("c", 10, 50), pin("d", 0, 90)];
    expect(groupPins(pins, ["a"], zoom, 1).slice(1)).toEqual([
      { ids: ["b", "c"], ...spot(0, 0), chosen: false, place: "under" },
      { ids: ["d"], ...spot(0, 90), chosen: false, place: "pill" },
    ]);
  });

  test("under several chosen pins it hangs from the lower edge of their round pin", () => {
    // The chosen round pin reaches 22 below the spot, so the hanging pin reaches from 22 to 66. d starts at 52.
    const pins = [pin("a", 0, 0), pin("b", 0, 0), pin("c", 5, 3), pin("d", 0, 90)];
    expect(groupPins(pins, ["a", "b"], zoom, 1).slice(1)).toEqual([
      { ids: ["c", "d"], ...spot(0, 0), chosen: false, place: "under" },
    ]);
  });

  test("what hangs starts at the lower edge of the chosen mark, or at the point of an exact pin's tip", () => {
    const exact = pin("a", 0, 0);
    const approximate = about("b", 0, 0);
    expect(hangsBelow([exact], 1)).toBe(0);
    expect(hangsBelow([exact], 3)).toBe(0);
    expect(hangsBelow([approximate], 1)).toBe(20);
    expect(hangsBelow([approximate], 3)).toBe(pinSize(approximate, true, 3).height / 2);
    expect(hangsBelow([approximate], 3)).toBeGreaterThan(20);
    expect(hangsBelow([exact, approximate], 1)).toBe(22);
    expect(hangsBelow([], 1)).toBe(0);
  });

  test("at one address the others always hang under the chosen pin, whichever kinds they are", () => {
    const kinds = { exact: pin, approximate: about };
    for (const chosen of Object.values(kinds)) {
      for (const others of [[pin], [about], [pin, pin], [pin, about], [about, about]]) {
        const pins = [chosen("a", 0, 0), ...others.map((kind, i) => kind(`b${i}`, 0, 0))];
        for (const z of [8, zoom, maxMapZoom]) {
          for (const scale of [1, 1.3, 3]) {
            expect(groupPins(pins, ["a"], z, scale)).toEqual([
              { ids: ["a"], ...spot(0, 0), chosen: true, place: "pill" },
              { ids: others.map((_, i) => `b${i}`), ...spot(0, 0), chosen: false, place: "under" },
            ]);
          }
        }
      }
    }
  });

  test("what is at the chosen address hangs there, also when a neighbour is close enough to join it", () => {
    // Without a chosen pin, b and c share a round pin halfway between them, which is clear of the chosen pin's middle.
    for (const [chosen, other, y] of [
      [about, pin, -50],
      [pin, about, 36],
      [pin, pin, -50],
      [about, about, -36],
    ] as const) {
      const pins = [chosen("a", 0, 0, "£8"), other("b", 0, 0, "From £12"), about("c", 40, y, "From £12")];
      expect(idsOf(groupPins(pins.slice(1), [], zoom, 1.5))).toEqual([["b", "c"]]);
      const under = groupPins(pins, ["a"], zoom, 1.5).find((mark) => mark.place === "under");
      expect(under?.ids).toContain("b");
      expect(under).toMatchObject(spot(0, 0));
    }
  });

  test("a chosen approximate pin hides what is under it, and what hangs starts at its lower edge", () => {
    // The chosen pill reaches 20 above and below its spot. The middle of an exact pill is 22 above its own spot.
    const places = (other: GroupPin) => groupPins([about("a", 0, 0), other], ["a"], zoom, 1).map((mark) => mark.place);
    expect(places(pin("b", 0, 41))).toEqual(["pill", "under"]);
    expect(places(pin("b", 0, 43))).toEqual(["pill", "pill"]);
    expect(places(about("b", 0, 19))).toEqual(["pill", "under"]);
    expect(places(about("b", 0, 21))).toEqual(["pill", "pill"]);

    // The hanging pin reaches from 20 to 64 below the spot, and a pill at 100 from 62. One at 104 starts at 66.
    const hanging = (y: number) => idsOf(groupPins([about("a", 0, 0), pin("b", 0, 0), pin("c", 0, y)], ["a"], zoom, 1));
    expect(hanging(100)).toEqual([["a"], ["b", "c"]]);
    expect(hanging(104)).toEqual([["a"], ["b"], ["c"]]);
  });

  test("without a hidden pin, nothing hangs below and a pin there is left alone", () => {
    const marks = groupPins([pin("a", 0, 0), pin("c", 10, 50)], ["a"], zoom, 1);
    expect(marks.map((mark) => mark.place)).toEqual(["pill", "pill"]);
  });
});

test("every id is in exactly one mark, and only the chosen mark stays on its own", () => {
  // Every third one is approximate.
  const mixed = scatter(120, 390, 480).map((p, i) => ({ ...p, approximate: i % 3 === 2 }));
  const pins = [...mixed, pin("same1", 100, 100), about("same2", 100, 100)];
  const ids = pins.map((p) => p.id).sort();
  for (const chosen of [[], ["p5"], ["same1"], ["same1", "same2"]]) {
    for (const z of [11, 13, zoom, 15.5, maxMapZoom]) {
      for (const scale of [1, 2.5]) {
        const marks = groupPins(pins, chosen, z, scale);
        expect(marks.flatMap((mark) => mark.ids).sort()).toEqual(ids);
        expect(marks.filter((mark) => mark.chosen).map((mark) => mark.ids)).toEqual(chosen.length ? [chosen] : []);
      }
    }
  }
});

describe("how far to zoom in", () => {
  // 390 by 480 points are left uncovered.
  const frame: MapFrame = { width: 390, height: 800, top: 100, bottom: 220 };
  const overlapsAt = (pins: GroupPin[], z: number) => groupPins(pins, [], z, 1).length < pins.length;

  test("things at the same spot can't be separated", () => {
    const same = ["a", "b"].map((id) => ({ id, ...leeds, text: "£8", approximate: false }));
    expect(zoomToSeparate(same, zoom, frame, 1)).toBeNull();
    // About a metre apart is no better.
    expect(zoomToSeparate([pin("a", 0, 0), pin("b", 0.2, 0)], zoom, frame, 1)).toBeNull();
  });

  test("a map that is already all the way in can't zoom", () => {
    const pins = [pin("a", 0, 0), pin("b", 30, 0)];
    expect(zoomToSeparate(pins, maxMapZoom, frame, 1)).toBeNull();
    expect(zoomToSeparate(pins, maxMapZoom - 0.009, frame, 1)).toBeNull();
    expect(zoomToSeparate(pins, maxMapZoom - 0.5, frame, 1)).toBe(maxMapZoom);
  });

  test("goes to the lowest zoom where no members overlap", () => {
    const pins = [pin("a", 0, 0), pin("b", 8, 0), pin("c", 4, 6)];
    const to = zoomToSeparate(pins, zoom, frame, 1) as number;
    expect(to).toBeGreaterThan(zoom + 1);
    expect(overlapsAt(pins, to)).toBe(false);
    expect(overlapsAt(pins, to - 0.01)).toBe(true);
  });

  test("goes in by at least 1, also when less would do", () => {
    expect(zoomToSeparate([pin("a", 0, 0), pin("b", 40, 0)], zoom, frame, 1)).toBe(zoom + 1);
  });

  test("goes no further than all members fit in the uncovered part, pins included", () => {
    // a and b need a lot of zoom, which would push c off the screen.
    const pins = [pin("a", 0, 0), pin("b", 2, 0), pin("c", 60, 0)];
    const to = zoomToSeparate(pins, zoom, frame, 1) as number;
    expect(60 * 2 ** (to - zoom) + 44).toBeCloseTo(frame.width, 3);

    // Down the screen the bars count, and a pill needs its height and its tip above its spot.
    const tall = [pin("a", 0, 0), pin("b", 2, 0), pin("c", 0, 60)];
    const down = zoomToSeparate(tall, zoom, frame, 1) as number;
    expect(60 * 2 ** (down - zoom) + 2 * (32 + 6)).toBeCloseTo(480, 3);
  });

  test("leaves room for the kind that reaches furthest from its spot", () => {
    const room = (pins: GroupPin[]) => 480 - 60 * 2 ** ((zoomToSeparate(pins, zoom, frame, 1) as number) - zoom);
    // Approximate pills reach half their height above and below their spots, exact ones their height and tip above.
    expect(room([about("a", 0, 0), about("b", 2, 0), about("c", 0, 60)])).toBeCloseTo(32, 3);
    expect(room([about("a", 0, 0), about("b", 2, 0), pin("c", 0, 60)])).toBeCloseTo(2 * (32 + 6), 3);
    expect(room([pin("a", 0, 0), about("b", 2, 0), about("c", 0, 60)])).toBeCloseTo(2 * (32 + 6), 3);
  });

  test("pulls an exact and an approximate pin apart, whichever is higher, unless they share a spot", () => {
    for (const y of [-6, 6]) {
      const pins = [about("a", 0, 0), pin("b", 0, y)];
      const to = zoomToSeparate(pins, zoom, frame, 1) as number;
      expect(overlapsAt(pins, to)).toBe(false);
      if (to > zoom + 1) expect(overlapsAt(pins, to - 0.01)).toBe(true);
    }
    expect(zoomToSeparate([about("a", 0, 0), pin("b", 0, 0)], zoom, frame, 1)).toBeNull();
  });

  test("goes in by 1 when the bars leave no room at all", () => {
    const covered = { width: 390, height: 300, top: 100, bottom: 220 };
    expect(zoomToSeparate([pin("a", 0, 0), pin("b", 4, 4)], zoom, covered, 1)).toBe(zoom + 1);
    // A map as narrow as its pins, with the pins straight above each other.
    const narrow = { ...frame, width: 44 };
    expect(zoomToSeparate([pin("a", 0, 0), pin("b", 0, 4)], zoom, narrow, 1)).toBeGreaterThan(zoom + 1);
  });

  test("still zooms when only some members share a spot", () => {
    const pins = [pin("a", 0, 0), pin("b", 0, 0), pin("c", 20, 0)];
    const to = zoomToSeparate(pins, zoom, frame, 1) as number;
    expect(to).toBeGreaterThan(zoom + 1);
    expect(to).toBeLessThanOrEqual(maxMapZoom);
  });

  test("large text needs more zoom", () => {
    const pins = [pin("a", 0, 0, "£14"), pin("b", 12, 0, "£14")];
    const usual = zoomToSeparate(pins, zoom, frame, 1) as number;
    expect(zoomToSeparate(pins, zoom, frame, 2)).toBeGreaterThan(usual);
  });
});

test("300 pins are grouped quickly, spread out, crowded or all at one spot", () => {
  const spread = scatter(300, 390, 480);
  const crowded = scatter(300, 40, 40);
  const same = spread.map((p) => ({ ...p, ...leeds }));
  for (const pins of [spread, crowded, same]) {
    const start = Date.now();
    const marks = groupPins(pins, ["p0"], zoom, 1);
    expect(Date.now() - start).toBeLessThan(500);
    expect(marks.flatMap((mark) => mark.ids)).toHaveLength(300);
  }
});
