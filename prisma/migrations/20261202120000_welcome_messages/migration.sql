-- CreateEnum
CREATE TYPE "WelcomeKind" AS ENUM ('welcome', 'leave');

-- CreateTable
CREATE TABLE "WelcomeMessage" (
    "guildId" TEXT NOT NULL,
    "kind" "WelcomeKind" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "channelId" TEXT,
    "text" TEXT,
    "image" TEXT,
    "thumbnail" TEXT DEFAULT '{user.avatar}',
    "color" INTEGER,
    "bots" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WelcomeMessage_pkey" PRIMARY KEY ("guildId","kind")
);

-- AddForeignKey
ALTER TABLE "WelcomeMessage" ADD CONSTRAINT "WelcomeMessage_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

