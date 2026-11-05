-- DropForeignKey
ALTER TABLE `workspaces` DROP FOREIGN KEY `workspaces_department_id_fkey`;

-- AlterTable
ALTER TABLE `workspaces` MODIFY `department_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `workspaces` ADD CONSTRAINT `workspaces_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `md_owner`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
