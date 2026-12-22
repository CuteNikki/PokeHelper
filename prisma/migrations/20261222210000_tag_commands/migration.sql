-- AlterTable
ALTER TABLE "Tag" ADD COLUMN     "commandId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Tag_commandId_key" ON "Tag"("commandId");
