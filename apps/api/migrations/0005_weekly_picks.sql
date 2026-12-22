-- Each town's picks for one week's email, made once and sent to everyone in that town.
-- picks is a JSON list of listings: null until made, an empty list when nothing is on. madeAt is when they were made.
-- triedAt is when a run last took this town, and tries counts the runs that failed.
-- Migrations only add: never edit this file once shipped.
CREATE TABLE "weekly_picks" (
  "week" TEXT NOT NULL,
  "townSlug" TEXT NOT NULL,
  "picks" TEXT,
  "madeAt" TEXT,
  "triedAt" TEXT,
  "tries" INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY ("week", "townSlug")
);
