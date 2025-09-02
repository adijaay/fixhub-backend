/*
  Warnings:

  - You are about to drop the column `roleProjectId` on the `project_users` table. All the data in the column will be lost.
  - Added the required column `role` to the `project_users` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `project_users` DROP FOREIGN KEY `project_users_roleProjectId_fkey`;

-- AlterTable
ALTER TABLE `project_users` DROP COLUMN `roleProjectId`,
    ADD COLUMN `role` VARCHAR(191) NOT NULL;
