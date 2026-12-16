-- AlterTable
ALTER TABLE "GuildLogs" ADD COLUMN     "disabledGroups" TEXT[] DEFAULT ARRAY[]::TEXT[];
