/*
  Warnings:

  - You are about to drop the column `comboPrice` on the `offers` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "offers" DROP COLUMN "comboPrice",
ADD COLUMN     "price" DECIMAL(10,2);
