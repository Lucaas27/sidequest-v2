-- A signed-in person's saved things and choices, kept so another phone can pick them up.
-- state is the AccountState JSON from packages/shared. Deleting the user removes the row.
-- Migrations only add: never edit this file once shipped.
CREATE TABLE "account_state" (
  "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "user" ("id") ON DELETE CASCADE,
  "state" TEXT NOT NULL,
  "updatedAt" TEXT NOT NULL
);
