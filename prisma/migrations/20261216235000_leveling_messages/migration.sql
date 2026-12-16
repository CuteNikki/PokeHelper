-- AlterTable
ALTER TABLE "GuildLeveling" ADD COLUMN     "levelUpMessage" JSONB,
ADD COLUMN     "monthlyMessage" JSONB,
ADD COLUMN     "weeklyMessage" JSONB;
