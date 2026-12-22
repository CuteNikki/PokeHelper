-- The weekly and the monthly leaderboard become the first two rounds of each server, with their settings and who won last

-- CreateEnum
CREATE TYPE "RoundUnit" AS ENUM ('days', 'weeks', 'months');

-- CreateTable
CREATE TABLE "LevelingRound" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "name" TEXT,
    "every" INTEGER NOT NULL,
    "unit" "RoundUnit" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "roleId" TEXT,
    "announce" BOOLEAN NOT NULL DEFAULT true,
    "message" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LevelingRound_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LevelingRoundResult" (
    "roundId" TEXT NOT NULL,
    "from" TIMESTAMP(3) NOT NULL,
    "to" TIMESTAMP(3) NOT NULL,
    "winnerId" TEXT,
    "xp" INTEGER,
    "roleId" TEXT,

    CONSTRAINT "LevelingRoundResult_pkey" PRIMARY KEY ("roundId","from")
);

-- The week and month each server is in, which started at the last reset, or when leveling was set up. One that's due ends right after this
INSERT INTO "LevelingRound" ("id", "guildId", "every", "unit", "startedAt", "roleId", "announce", "message", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, "guildId", 1, 'weeks'::"RoundUnit", date_trunc('week', COALESCE("weeklyLastResetAt", "createdAt")),
       "weeklyReward", "weeklyResetMessages", "weeklyMessage", "createdAt", now() AT TIME ZONE 'UTC'
FROM "GuildLeveling"
UNION ALL
SELECT gen_random_uuid()::text, "guildId", 1, 'months'::"RoundUnit", date_trunc('month', COALESCE("monthlyLastResetAt", "createdAt")),
       "monthlyReward", "monthlyResetMessages", "monthlyMessage", "createdAt", now() AT TIME ZONE 'UTC'
FROM "GuildLeveling";

-- Who won last, with the role they got, or for winners from before that was remembered, the one set now
INSERT INTO "LevelingRoundResult" ("roundId", "from", "to", "winnerId", "roleId")
SELECT r."id", r."startedAt" - INTERVAL '1 week', r."startedAt", l."weeklyLastWinner", COALESCE(l."weeklyWinnerRole", l."weeklyReward")
FROM "LevelingRound" r JOIN "GuildLeveling" l USING ("guildId") WHERE r."unit" = 'weeks' AND l."weeklyLastWinner" IS NOT NULL
UNION ALL
SELECT r."id", r."startedAt" - INTERVAL '1 month', r."startedAt", l."monthlyLastWinner", COALESCE(l."monthlyWinnerRole", l."monthlyReward")
FROM "LevelingRound" r JOIN "GuildLeveling" l USING ("guildId") WHERE r."unit" = 'months' AND l."monthlyLastWinner" IS NOT NULL;

-- AlterTable
ALTER TABLE "GuildLeveling" DROP COLUMN "monthlyLastResetAt",
DROP COLUMN "monthlyLastWinner",
DROP COLUMN "monthlyMessage",
DROP COLUMN "monthlyResetMessages",
DROP COLUMN "monthlyReward",
DROP COLUMN "monthlyWinnerRole",
DROP COLUMN "weeklyLastResetAt",
DROP COLUMN "weeklyLastWinner",
DROP COLUMN "weeklyMessage",
DROP COLUMN "weeklyResetMessages",
DROP COLUMN "weeklyReward",
DROP COLUMN "weeklyWinnerRole";

-- CreateIndex
CREATE INDEX "LevelingRound_guildId_idx" ON "LevelingRound"("guildId");

-- CreateIndex
CREATE INDEX "LevelingRoundResult_winnerId_idx" ON "LevelingRoundResult"("winnerId");

-- AddForeignKey
ALTER TABLE "LevelingRound" ADD CONSTRAINT "LevelingRound_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "GuildLeveling"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LevelingRoundResult" ADD CONSTRAINT "LevelingRoundResult_roundId_fkey" FOREIGN KEY ("roundId") REFERENCES "LevelingRound"("id") ON DELETE CASCADE ON UPDATE CASCADE;
