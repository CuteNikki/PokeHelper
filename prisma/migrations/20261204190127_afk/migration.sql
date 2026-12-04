-- AlterTable
ALTER TABLE "User" ADD COLUMN     "afkReason" TEXT,
ADD COLUMN     "afkSince" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AfkMention" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "messageId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AfkMention_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AfkMention_userId_idx" ON "AfkMention"("userId");

-- CreateIndex
CREATE INDEX "AfkMention_authorId_idx" ON "AfkMention"("authorId");

-- AddForeignKey
ALTER TABLE "AfkMention" ADD CONSTRAINT "AfkMention_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE;
