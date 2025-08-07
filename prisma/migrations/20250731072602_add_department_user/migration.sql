-- AlterTable
ALTER TABLE `md_owner` ADD COLUMN `parent_id` INTEGER NULL;

-- AlterTable
ALTER TABLE `users` ADD COLUMN `department_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `users` ADD CONSTRAINT `users_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `md_owner`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `md_owner` ADD CONSTRAINT `md_owner_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `md_owner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
