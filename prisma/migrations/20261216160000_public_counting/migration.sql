-- Servers can have their counting game on the website too, where it's also ranked with the other servers' ones
ALTER TABLE "GuildCounting" ADD COLUMN "publicLeaderboard" BOOLEAN NOT NULL DEFAULT false;
