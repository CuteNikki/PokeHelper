-- AlterTable
ALTER TABLE "CountingEntry" ADD COLUMN     "channelId" TEXT;

-- Milestones so far are taken to be in the game's current channel, the only one known
UPDATE "CountingEntry" e SET "channelId" = g."channelId" FROM "GuildCounting" g WHERE g."guildId" = e."guildId";

ALTER TABLE "CountingEntry" ALTER COLUMN "channelId" SET NOT NULL;
