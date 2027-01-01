-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN     "batchId" TEXT;

-- CreateTable
CREATE TABLE "NoticeDraft" (
    "id" TEXT NOT NULL,
    "environment" TEXT NOT NULL,
    "owner" TEXT NOT NULL,
    "content" JSONB NOT NULL,
    "recipients" TEXT[],
    "starts" TIMESTAMP(3) NOT NULL,
    "ends" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "closed" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NoticeDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "NoticeDraft_environment_owner_updatedAt_idx" ON "NoticeDraft"("environment", "owner", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Announcement_batchId_recipient_key" ON "Announcement"("batchId", "recipient");
