-- AlterTable
ALTER TABLE "Guild" ADD COLUMN     "modmailCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "GuildModmail" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "channelId" TEXT,
    "showNames" BOOLEAN NOT NULL DEFAULT true,
    "pingRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "greeting" TEXT,
    "logChannelId" TEXT,
    "autoCloseHours" INTEGER,
    "rating" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuildModmail_pkey" PRIMARY KEY ("guildId")
);

-- CreateTable
CREATE TABLE "ModmailTalk" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'open',
    "startedById" TEXT,
    "claimedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "firstResponseAt" TIMESTAMP(3),
    "lastActivityAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "warnedAt" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closeReason" TEXT,
    "rating" INTEGER,

    CONSTRAINT "ModmailTalk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModmailMessage" (
    "threadMessageId" TEXT NOT NULL,
    "dmMessageId" TEXT NOT NULL,
    "fromMember" BOOLEAN NOT NULL,
    "talkId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModmailMessage_pkey" PRIMARY KEY ("threadMessageId")
);

-- CreateTable
CREATE TABLE "ModmailBlock" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "byId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModmailBlock_pkey" PRIMARY KEY ("guildId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ModmailTalk_threadId_key" ON "ModmailTalk"("threadId");

-- CreateIndex
CREATE INDEX "ModmailTalk_userId_status_idx" ON "ModmailTalk"("userId", "status");

-- CreateIndex
CREATE INDEX "ModmailTalk_status_lastActivityAt_idx" ON "ModmailTalk"("status", "lastActivityAt");

-- CreateIndex
CREATE UNIQUE INDEX "ModmailTalk_guildId_number_key" ON "ModmailTalk"("guildId", "number");

-- CreateIndex
CREATE UNIQUE INDEX "ModmailMessage_dmMessageId_key" ON "ModmailMessage"("dmMessageId");

-- CreateIndex
CREATE INDEX "ModmailMessage_talkId_idx" ON "ModmailMessage"("talkId");

-- AddForeignKey
ALTER TABLE "GuildModmail" ADD CONSTRAINT "GuildModmail_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModmailTalk" ADD CONSTRAINT "ModmailTalk_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModmailMessage" ADD CONSTRAINT "ModmailMessage_talkId_fkey" FOREIGN KEY ("talkId") REFERENCES "ModmailTalk"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModmailBlock" ADD CONSTRAINT "ModmailBlock_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;
