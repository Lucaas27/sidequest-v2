import { z } from "zod";

// GET /town-counts.json on the website: how many things are on this weekend in each front page town, by town slug.
// A town whose listings could not be read is left out.
export const TownCounts = z.object({
  counts: z.record(z.string(), z.number().int().min(0)),
});
export type TownCounts = z.infer<typeof TownCounts>;

// One town's weekend count as the website keeps it beside the town page, with the UK date (YYYY-MM-DD) it was made.
export const KeptTownCount = z.object({
  count: z.number().int().min(0),
  date: z.iso.date(),
});
export type KeptTownCount = z.infer<typeof KeptTownCount>;
