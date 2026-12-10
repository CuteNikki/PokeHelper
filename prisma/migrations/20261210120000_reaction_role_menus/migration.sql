-- CreateEnum
CREATE TYPE "RoleMenuStyle" AS ENUM ('buttons', 'reactions');

-- AlterTable
ALTER TABLE "ReactionRoleMenu" ADD COLUMN     "removeOnUnreact" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "style" "RoleMenuStyle" NOT NULL DEFAULT 'buttons';
