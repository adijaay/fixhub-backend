/*
  Warnings:

  - A unique constraint covering the columns `[document_type,year]` on the table `document_counters` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `document_counters` ADD COLUMN `document_type` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `document_counters_document_type_year_key` ON `document_counters`(`document_type`, `year`);
