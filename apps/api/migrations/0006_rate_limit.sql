-- How many sign-in requests came from one address lately, per route. Better Auth reads and writes it, and clears old rows.
-- key is the client address and the route. lastRequest is in milliseconds since 1970.
-- Migrations only add: never edit this file once shipped.
CREATE TABLE "rateLimit" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL UNIQUE,
  "count" INTEGER NOT NULL,
  "lastRequest" INTEGER NOT NULL
);
CREATE INDEX "rateLimit_lastRequest_idx" ON "rateLimit" ("lastRequest");
