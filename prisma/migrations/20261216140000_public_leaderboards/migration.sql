-- Servers can have their leaderboard on the website, which everyone can open, and members can stay out of it
ALTER TABLE "GuildLeveling" ADD COLUMN "publicLeaderboard" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "hiddenOnWebsite" BOOLEAN NOT NULL DEFAULT false;
