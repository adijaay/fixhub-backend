/*
  Warnings:

  - You are about to drop the column `status` on the `project_history` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `project_history` DROP COLUMN `status`,
    ADD COLUMN `status_phase` VARCHAR(191) NULL,
    ADD COLUMN `status_project` VARCHAR(191) NULL;
