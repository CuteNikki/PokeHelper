-- CreateEnum
CREATE TYPE "XpResult" AS ENUM ('counted', 'cooldown', 'channel', 'role', 'alone', 'deafened', 'afk');

-- CreateTable
CREATE TABLE "LevelingMessage" (
    "messageId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "result" "XpResult" NOT NULL,
    "baseXp" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,

    CONSTRAINT "LevelingMessage_pkey" PRIMARY KEY ("messageId")
);

-- CreateTable
CREATE TABLE "LevelingVoice" (
    "id" SERIAL NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "from" TIMESTAMP(3) NOT NULL,
    "to" TIMESTAMP(3) NOT NULL,
    "minutes" INTEGER NOT NULL,
    "result" "XpResult" NOT NULL,
    "baseXp" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,

    CONSTRAINT "LevelingVoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LevelingDay" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "messages" INTEGER NOT NULL DEFAULT 0,
    "counted" INTEGER NOT NULL DEFAULT 0,
    "cooldown" INTEGER NOT NULL DEFAULT 0,
    "voiceMinutes" INTEGER NOT NULL DEFAULT 0,
    "voiceCounted" INTEGER NOT NULL DEFAULT 0,
    "baseXp" INTEGER NOT NULL DEFAULT 0,
    "xp" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "LevelingDay_pkey" PRIMARY KEY ("guildId","day","userId")
);

-- CreateIndex
CREATE INDEX "LevelingMessage_guildId_sentAt_idx" ON "LevelingMessage"("guildId", "sentAt");

-- CreateIndex
CREATE INDEX "LevelingMessage_userId_guildId_sentAt_idx" ON "LevelingMessage"("userId", "guildId", "sentAt");

-- CreateIndex
CREATE INDEX "LevelingMessage_sentAt_idx" ON "LevelingMessage"("sentAt");

-- CreateIndex
CREATE INDEX "LevelingVoice_guildId_from_idx" ON "LevelingVoice"("guildId", "from");

-- CreateIndex
CREATE INDEX "LevelingVoice_userId_guildId_from_idx" ON "LevelingVoice"("userId", "guildId", "from");

-- CreateIndex
CREATE INDEX "LevelingVoice_from_idx" ON "LevelingVoice"("from");

-- CreateIndex
CREATE INDEX "LevelingDay_userId_idx" ON "LevelingDay"("userId");

