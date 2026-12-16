-- AlterTable
ALTER TABLE "ReactionRoleMenu" ADD COLUMN     "ownMessage" BOOLEAN NOT NULL DEFAULT true;

-- Until now, reactions were always on a message that was already there
UPDATE "ReactionRoleMenu" SET "ownMessage" = false WHERE "style" = 'reactions';
