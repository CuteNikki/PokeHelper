-- Leaderboards on the website are on unless a server turns them off. No server had changed it yet, so all of them are switched on
ALTER TABLE "GuildCounting" ALTER COLUMN "publicLeaderboard" SET DEFAULT true;
ALTER TABLE "GuildLeveling" ALTER COLUMN "publicLeaderboard" SET DEFAULT true;
UPDATE "GuildCounting" SET "publicLeaderboard" = true;
UPDATE "GuildLeveling" SET "publicLeaderboard" = true;
