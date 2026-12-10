-- DropIndex
DROP INDEX "ReactionRoleMenu_messageId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "ReactionRoleMenu_messageId_key" ON "ReactionRoleMenu"("messageId");
