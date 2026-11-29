-- CreateTable
CREATE TABLE "ActionCount" (
    "userId" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ActionCount_pkey" PRIMARY KEY ("userId","targetId","action")
);

-- CreateIndex
CREATE INDEX "ActionCount_targetId_idx" ON "ActionCount"("targetId");

-- AddForeignKey
ALTER TABLE "ActionCount" ADD CONSTRAINT "ActionCount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE;

