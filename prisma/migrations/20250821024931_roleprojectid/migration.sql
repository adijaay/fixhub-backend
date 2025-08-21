/*
  Warnings:

  - You are about to drop the column `roleProject` on the `project_users` table. All the data in the column will be lost.
  - Added the required column `roleProjectId` to the `project_users` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `project_users` DROP FOREIGN KEY `project_users_roleProject_fkey`;

-- AlterTable
ALTER TABLE `project_users` DROP COLUMN `roleProject`,
    ADD COLUMN `roleProjectId` INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE `project_users` ADD CONSTRAINT `project_users_roleProjectId_fkey` FOREIGN KEY (`roleProjectId`) REFERENCES `role_project`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
