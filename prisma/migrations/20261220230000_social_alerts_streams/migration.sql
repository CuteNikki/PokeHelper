-- AlterEnum
ALTER TYPE "AlertPlatform" ADD VALUE IF NOT EXISTS 'twitch';

-- CreateEnum
CREATE TYPE "AlertPosts" AS ENUM ('all', 'videos', 'streams');

-- AlterTable
ALTER TABLE "SocialAlert" ADD COLUMN     "liveMessage" JSONB,
ADD COLUMN     "posts" "AlertPosts" NOT NULL DEFAULT 'all',
DROP COLUMN "message",
ADD COLUMN     "message" JSONB;
