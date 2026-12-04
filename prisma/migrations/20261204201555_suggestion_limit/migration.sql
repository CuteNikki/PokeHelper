-- AlterTable
ALTER TABLE "GuildSuggestions" ADD COLUMN     "limitCount" INTEGER,
ADD COLUMN     "limitHours" INTEGER NOT NULL DEFAULT 24;
