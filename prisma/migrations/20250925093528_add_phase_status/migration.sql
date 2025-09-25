/*
  Warnings:

  - You are about to drop the column `status` on the `projects` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `projects` DROP COLUMN `status`,
    ADD COLUMN `phase_status` VARCHAR(191) NULL;
