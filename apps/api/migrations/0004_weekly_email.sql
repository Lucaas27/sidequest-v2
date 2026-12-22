-- Who asked for the weekly email, and for which town. No row means off. Deleting the user removes the row.
-- token goes in the unsubscribe link and never changes. apiOrigin is the API's own address when the choice was made.
-- sentWeek is the last week an email was sent for, empty until the first one.
-- Migrations only add: never edit this file once shipped.
CREATE TABLE "weekly_email" (
  "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "on" INTEGER NOT NULL DEFAULT 0,
  "townSlug" TEXT NOT NULL,
  "token" TEXT NOT NULL UNIQUE,
  "apiOrigin" TEXT NOT NULL,
  "changedAt" TEXT NOT NULL,
  "sentWeek" TEXT
);
CREATE INDEX "weekly_email_on_sentWeek_idx" ON "weekly_email" ("on", "sentWeek");
