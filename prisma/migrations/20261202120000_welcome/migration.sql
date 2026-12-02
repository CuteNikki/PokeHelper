-- CreateTable
CREATE TABLE "GuildWelcome" (
    "guildId" TEXT NOT NULL,
    "welcomeEnabled" BOOLEAN NOT NULL DEFAULT true,
    "welcomeChannelId" TEXT,
    "welcomeText" TEXT,
    "welcomeImage" TEXT,
    "welcomeThumbnail" TEXT NOT NULL DEFAULT 'member',
    "welcomeColor" INTEGER,
    "welcomeBots" BOOLEAN NOT NULL DEFAULT false,
    "leaveEnabled" BOOLEAN NOT NULL DEFAULT true,
    "leaveChannelId" TEXT,
    "leaveText" TEXT,
    "leaveImage" TEXT,
    "leaveThumbnail" TEXT NOT NULL DEFAULT 'member',
    "leaveColor" INTEGER,
    "leaveBots" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildWelcome_pkey" PRIMARY KEY ("guildId")
);

-- AddForeignKey
ALTER TABLE "GuildWelcome" ADD CONSTRAINT "GuildWelcome_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;
