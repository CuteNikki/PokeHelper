-- CreateEnum
CREATE TYPE "StatsKind" AS ENUM ('members', 'humans', 'bots', 'boosts', 'role');

-- AlterTable
ALTER TABLE "Guild" ADD COLUMN     "statsChannelsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "StatsChannel" (
    "id" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "kind" "StatsKind" NOT NULL,
    "roleId" TEXT,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "guildId" TEXT NOT NULL,

    CONSTRAINT "StatsChannel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StatsChannel_channelId_key" ON "StatsChannel"("channelId");

-- CreateIndex
CREATE INDEX "StatsChannel_guildId_idx" ON "StatsChannel"("guildId");

-- AddForeignKey
ALTER TABLE "StatsChannel" ADD CONSTRAINT "StatsChannel_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

