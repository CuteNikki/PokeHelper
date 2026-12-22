-- AlterTable
ALTER TABLE "Reminder" ADD COLUMN     "failingSince" TIMESTAMP(3),
ADD COLUMN     "retries" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "retryAt" TIMESTAMP(3);
