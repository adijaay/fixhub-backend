-- AlterTable
ALTER TABLE `standards_policies` ADD COLUMN `owner_id` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `standards_policies` ADD CONSTRAINT `standards_policies_owner_id_fkey` FOREIGN KEY (`owner_id`) REFERENCES `md_owner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
