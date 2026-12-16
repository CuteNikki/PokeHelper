-- XP before multipliers, so servers with and without them can be compared
ALTER TABLE "UserLeveling" ADD COLUMN "baseXp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "UserLevelingWeekly" ADD COLUMN "baseXp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "UserLevelingMonthly" ADD COLUMN "baseXp" INTEGER NOT NULL DEFAULT 0;

-- What was earned so far can't be split up anymore, and hardly any of it had a multiplier
UPDATE "UserLeveling" SET "baseXp" = "xp";
UPDATE "UserLevelingWeekly" SET "baseXp" = "xp";
UPDATE "UserLevelingMonthly" SET "baseXp" = "xp";
