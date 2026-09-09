-- AlterTable
ALTER TABLE "offers" ADD COLUMN     "comboPrice" DECIMAL(10,2),
ADD COLUMN     "isCombo" BOOLEAN NOT NULL DEFAULT false;
