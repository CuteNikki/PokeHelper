-- CreateTable
CREATE TABLE "ChangeEntry" (
    "id" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "item" TEXT,
    "fields" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChangeEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChangeEntry_guildId_createdAt_idx" ON "ChangeEntry"("guildId", "createdAt");

-- CreateIndex
CREATE INDEX "ChangeEntry_userId_idx" ON "ChangeEntry"("userId");

-- CreateIndex
CREATE INDEX "ChangeEntry_createdAt_idx" ON "ChangeEntry"("createdAt");
