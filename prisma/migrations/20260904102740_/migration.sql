/*
  Warnings:

  - You are about to drop the column `isCombo` on the `offers` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `offers` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[menuItemId]` on the table `offers` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `menuItemId` to the `offers` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN     "isCombo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "offers" DROP COLUMN "isCombo",
DROP COLUMN "price",
ADD COLUMN     "menuItemId" INTEGER NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "offers_menuItemId_key" ON "offers"("menuItemId");

-- AddForeignKey
ALTER TABLE "offers" ADD CONSTRAINT "offers_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "menu_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
