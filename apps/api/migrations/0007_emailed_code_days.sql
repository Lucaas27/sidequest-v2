-- How many sign-in codes were emailed for one client address on one day, for the daily limit. Written by the auth module,
-- which also deletes the days before, so no internet address is kept for longer than needed.
-- day is the UTC date, such as 2026-12-22, because the email provider counts its days in UTC too.
-- Migrations only add: never edit this file once shipped.
CREATE TABLE "emailed_code_days" (
  "day" TEXT NOT NULL,
  "address" TEXT NOT NULL,
  "count" INTEGER NOT NULL,
  PRIMARY KEY ("day", "address")
);
