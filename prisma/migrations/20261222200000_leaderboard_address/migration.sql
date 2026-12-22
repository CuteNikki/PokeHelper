-- AlterTable
ALTER TABLE "Guild" ADD COLUMN     "leaderboardAddress" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Guild_leaderboardAddress_key" ON "Guild"("leaderboardAddress");
