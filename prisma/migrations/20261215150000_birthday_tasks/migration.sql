-- CreateEnum
CREATE TYPE "BirthdayTaskKind" AS ENUM ('role', 'announcement');

-- CreateTable
CREATE TABLE "BirthdayTask" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "BirthdayTaskKind" NOT NULL,
    "year" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BirthdayTask_pkey" PRIMARY KEY ("guildId","userId","kind")
);

-- CreateIndex
CREATE INDEX "BirthdayTask_userId_idx" ON "BirthdayTask"("userId");

-- AddForeignKey
ALTER TABLE "BirthdayTask" ADD CONSTRAINT "BirthdayTask_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BirthdayTask" ADD CONSTRAINT "BirthdayTask_userId_fkey" FOREIGN KEY ("userId") REFERENCES "UserBirthday"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

