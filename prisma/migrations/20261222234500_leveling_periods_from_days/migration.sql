-- Weeks and months are the sum of their days from now on. What was earned in them before the days were noted goes in as one amount per member,
-- on the first day of the week and of the month each server is in, so its leaderboards stay the same. Those days have XP without any messages
-- or time in voice.
WITH "period" AS (
  -- The week and month the last reset was in, as one that's due hasn't been done yet
  SELECT "Guild"."guildId",
         date_trunc('week', COALESCE("weeklyLastResetAt", "GuildLeveling"."createdAt", now() AT TIME ZONE 'UTC')) AS "week",
         date_trunc('month', COALESCE("monthlyLastResetAt", "GuildLeveling"."createdAt", now() AT TIME ZONE 'UTC')) AS "month"
  FROM "Guild" LEFT JOIN "GuildLeveling" USING ("guildId")
), "missing" AS (
  -- What the days don't have yet
  SELECT "guildId", "userId", "week", "month",
         COALESCE(w."xp", 0) - COALESCE(d."weekXp", 0) AS "weekXp", COALESCE(w."baseXp", 0) - COALESCE(d."weekBaseXp", 0) AS "weekBaseXp",
         COALESCE(m."xp", 0) - COALESCE(d."monthXp", 0) AS "monthXp", COALESCE(m."baseXp", 0) - COALESCE(d."monthBaseXp", 0) AS "monthBaseXp"
  FROM "UserLevelingWeekly" w
  FULL JOIN "UserLevelingMonthly" m USING ("guildId", "userId")
  JOIN "period" USING ("guildId")
  LEFT JOIN (
    SELECT "guildId", "userId",
           SUM("xp") FILTER (WHERE "day" >= "week") AS "weekXp", SUM("baseXp") FILTER (WHERE "day" >= "week") AS "weekBaseXp",
           SUM("xp") FILTER (WHERE "day" >= "month") AS "monthXp", SUM("baseXp") FILTER (WHERE "day" >= "month") AS "monthBaseXp"
    FROM "LevelingDay" JOIN "period" USING ("guildId") GROUP BY 1, 2
  ) d USING ("guildId", "userId")
), "added" AS (
  -- The one that started last is part of the other, which gets the rest
  SELECT "guildId", "userId", GREATEST("week", "month") AS "day",
         CASE WHEN "week" >= "month" THEN "weekXp" ELSE "monthXp" END AS "xp",
         CASE WHEN "week" >= "month" THEN "weekBaseXp" ELSE "monthBaseXp" END AS "baseXp"
  FROM "missing"
  UNION ALL
  SELECT "guildId", "userId", LEAST("week", "month"),
         CASE WHEN "week" >= "month" THEN "monthXp" - "weekXp" ELSE "weekXp" - "monthXp" END,
         CASE WHEN "week" >= "month" THEN "monthBaseXp" - "weekBaseXp" ELSE "weekBaseXp" - "monthBaseXp" END
  FROM "missing"
)
INSERT INTO "LevelingDay" ("guildId", "userId", "day", "xp", "baseXp")
SELECT "guildId", "userId", "day", SUM(GREATEST("xp", 0))::int, SUM(GREATEST("baseXp", 0))::int
FROM "added" GROUP BY 1, 2, 3 HAVING SUM(GREATEST("xp", 0)) > 0 OR SUM(GREATEST("baseXp", 0)) > 0
ON CONFLICT ("guildId", "day", "userId") DO UPDATE
SET "xp" = "LevelingDay"."xp" + EXCLUDED."xp", "baseXp" = "LevelingDay"."baseXp" + EXCLUDED."baseXp";

-- DropTable
DROP TABLE "UserLevelingWeekly";

-- DropTable
DROP TABLE "UserLevelingMonthly";
