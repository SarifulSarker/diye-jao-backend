-- AlterTable
ALTER TABLE "menu_items" ALTER COLUMN "totalOrderedCount" DROP NOT NULL;

-- CreateTable
CREATE TABLE "admin_push_tokens" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "deviceId" TEXT NOT NULL,
    "fcmToken" TEXT NOT NULL,
    "platform" TEXT NOT NULL DEFAULT 'Web',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admin_push_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "admin_push_tokens_fcmToken_key" ON "admin_push_tokens"("fcmToken");

-- CreateIndex
CREATE INDEX "admin_push_tokens_userId_idx" ON "admin_push_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "admin_push_tokens_userId_deviceId_key" ON "admin_push_tokens"("userId", "deviceId");

-- AddForeignKey
ALTER TABLE "admin_push_tokens" ADD CONSTRAINT "admin_push_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
