-- CreateEnum
CREATE TYPE "BlacklistKind" AS ENUM ('user', 'server');

-- CreateEnum
CREATE TYPE "BlacklistEnding" AS ENUM ('lifted', 'replaced', 'appealed');

-- CreateTable
CREATE TABLE "BlacklistEntry" (
    "id" TEXT NOT NULL,
    "number" SERIAL NOT NULL,
    "kind" "BlacklistKind" NOT NULL,
    "targetId" TEXT NOT NULL,
    "name" TEXT,
    "moderatorId" TEXT,
    "reason" TEXT,
    "expiresAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endedById" TEXT,
    "endReason" TEXT,
    "ending" "BlacklistEnding",
    "appealText" TEXT,
    "appealedAt" TIMESTAMP(3),
    "appealedById" TEXT,
    "appealDeniedAt" TIMESTAMP(3),
    "appealDeniedById" TEXT,
    "appealAnswer" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BlacklistEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BlacklistEntry_number_key" ON "BlacklistEntry"("number");

-- CreateIndex
CREATE INDEX "BlacklistEntry_kind_targetId_idx" ON "BlacklistEntry"("kind", "targetId");
