-- AlterTable
ALTER TABLE "CountingRun" ADD COLUMN     "trackedAt" TIMESTAMP(3),
ADD COLUMN     "trackedFrom" INTEGER;

-- An ongoing run from before tracking, in a game that never had another run, counted every number since tracking started,
-- so the first one counted since is the current number less everything members counted, and the run was created when it was counted
UPDATE "CountingRun" r
SET "trackedFrom" = g."currentNumber" - (SELECT COALESCE(SUM(u."counted"), 0) FROM "CountingUser" u WHERE u."guildId" = r."guildId") + 1,
    "trackedAt" = r."createdAt"
FROM "GuildCounting" g
WHERE g."guildId" = r."guildId"
  AND r."startedAt" IS NULL
  AND r."endedAt" IS NULL
  AND (SELECT COUNT(*) FROM "CountingRun" o WHERE o."guildId" = r."guildId") = 1
  AND g."currentNumber" > (SELECT COALESCE(SUM(u."counted"), 0) FROM "CountingUser" u WHERE u."guildId" = r."guildId");
