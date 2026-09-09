/*
  Warnings:

  - A unique constraint covering the columns `[homepagePosition]` on the table `menu_items` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "offers" DROP CONSTRAINT "offers_menuItemId_fkey";

-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "homepagePosition" INTEGER;

-- AlterTable
ALTER TABLE "offers" ALTER COLUMN "menuItemId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "menu_items_homepagePosition_key" ON "menu_items"("homepagePosition");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
