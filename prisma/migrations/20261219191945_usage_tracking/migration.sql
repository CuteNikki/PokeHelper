-- CreateEnum
CREATE TYPE "UsageKind" AS ENUM ('command', 'button', 'select', 'modal', 'message', 'join', 'leave');

-- CreateTable
CREATE TABLE "UsageHour" (
    "guildId" TEXT NOT NULL,
    "hour" TIMESTAMP(3) NOT NULL,
    "kind" "UsageKind" NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "UsageHour_pkey" PRIMARY KEY ("guildId","hour","kind","name")
);

-- CreateTable
CREATE TABLE "UsageDay" (
    "guildId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "kind" "UsageKind" NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "UsageDay_pkey" PRIMARY KEY ("guildId","day","kind","name")
);

-- CreateTable
CREATE TABLE "UsageMember" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TIMESTAMP(3) NOT NULL,
    "kind" "UsageKind" NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "UsageMember_pkey" PRIMARY KEY ("guildId","userId","day","kind","name")
);

-- CreateIndex
CREATE INDEX "UsageHour_hour_idx" ON "UsageHour"("hour");

-- CreateIndex
CREATE INDEX "UsageDay_day_idx" ON "UsageDay"("day");

-- CreateIndex
CREATE INDEX "UsageMember_userId_idx" ON "UsageMember"("userId");

-- CreateIndex
CREATE INDEX "UsageMember_day_idx" ON "UsageMember"("day");
