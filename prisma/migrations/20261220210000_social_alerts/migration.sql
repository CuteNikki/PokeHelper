-- CreateEnum
CREATE TYPE "AlertPlatform" AS ENUM ('youtube', 'bluesky', 'rss');

-- AlterTable
ALTER TABLE "Guild" ADD COLUMN     "socialAlertsEnabled" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "SocialAlert" (
    "id" TEXT NOT NULL,
    "platform" "AlertPlatform" NOT NULL,
    "source" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "roleId" TEXT,
    "message" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "seen" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "checkedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "guildId" TEXT NOT NULL,

    CONSTRAINT "SocialAlert_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SocialAlert_guildId_idx" ON "SocialAlert"("guildId");

-- CreateIndex
CREATE UNIQUE INDEX "SocialAlert_guildId_platform_source_key" ON "SocialAlert"("guildId", "platform", "source");

-- AddForeignKey
ALTER TABLE "SocialAlert" ADD CONSTRAINT "SocialAlert_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

