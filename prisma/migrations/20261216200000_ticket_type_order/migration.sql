-- AlterTable
ALTER TABLE "TicketType" ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0;

-- Types keep the order they were added in
UPDATE "TicketType"
SET "position" = "ordered"."position"
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "panelId" ORDER BY "createdAt") - 1 AS "position"
  FROM "TicketType"
) AS "ordered"
WHERE "TicketType"."id" = "ordered"."id";
