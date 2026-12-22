// The phone app is type checked without Node's own types, so the few parts used here are named by hand.
declare const __dirname: string;
const { readFileSync } = require("node:fs") as {
  readFileSync: (path: string) => { equals: (other: unknown) => boolean };
};

// The web map loads this second file by its address, so a copy is served from public/. An old copy could stop the map.
test("the web map's worker file is the same as the installed library's", () => {
  const installed = readFileSync(`${__dirname}/../../../../../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs`);
  const served = readFileSync(`${__dirname}/../../../public/maplibre-gl-worker.mjs`);
  // Copy the file again when this fails, which happens after an update of maplibre-gl.
  expect(served.equals(installed)).toBe(true);
});
