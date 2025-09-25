-- AlterTable
ALTER TABLE `project_products` ADD COLUMN `desc` VARCHAR(191) NULL,
    ADD COLUMN `status` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `projects` ADD COLUMN `client_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `md_clients`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
