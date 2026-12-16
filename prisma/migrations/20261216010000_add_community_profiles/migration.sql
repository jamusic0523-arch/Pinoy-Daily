-- AlterTable
ALTER TABLE "User" ADD COLUMN "bio" VARCHAR(160);

-- CreateTable
CREATE TABLE "CommunityFollowRequest" (
    "id" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CommunityFollowRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CommunityFollowRequest_recipientId_status_createdAt_idx" ON "CommunityFollowRequest"("recipientId", "status", "createdAt");
CREATE INDEX "CommunityFollowRequest_senderId_status_createdAt_idx" ON "CommunityFollowRequest"("senderId", "status", "createdAt");
CREATE UNIQUE INDEX "CommunityFollowRequest_senderId_recipientId_key" ON "CommunityFollowRequest"("senderId", "recipientId");

-- AddForeignKey
ALTER TABLE "CommunityFollowRequest" ADD CONSTRAINT "CommunityFollowRequest_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommunityFollowRequest" ADD CONSTRAINT "CommunityFollowRequest_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
