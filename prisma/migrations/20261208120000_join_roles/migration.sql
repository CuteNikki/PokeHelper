-- CreateTable
CREATE TABLE "JoinRoles" (
    "guildId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "memberRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "botRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JoinRoles_pkey" PRIMARY KEY ("guildId")
);

-- AddForeignKey
ALTER TABLE "JoinRoles" ADD CONSTRAINT "JoinRoles_guildId_fkey" FOREIGN KEY ("guildId") REFERENCES "Guild"("guildId") ON DELETE CASCADE ON UPDATE CASCADE;

