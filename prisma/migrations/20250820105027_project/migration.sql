/*
  Warnings:

  - You are about to drop the column `owner_id` on the `projects` table. All the data in the column will be lost.
  - You are about to drop the column `owner_name` on the `projects` table. All the data in the column will be lost.
  - You are about to alter the column `value` on the `projects` table. The data in that column could be lost. The data in that column will be cast from `Int` to `Double`.

*/
-- DropForeignKey
ALTER TABLE `projects` DROP FOREIGN KEY `projects_owner_id_fkey`;

-- AlterTable
ALTER TABLE `projects` DROP COLUMN `owner_id`,
    DROP COLUMN `owner_name`,
    ADD COLUMN `account_type` VARCHAR(191) NULL,
    ADD COLUMN `frequency` VARCHAR(191) NULL,
    ADD COLUMN `mD_OwnerId` INTEGER NULL,
    ADD COLUMN `phase` VARCHAR(191) NULL,
    ADD COLUMN `risk` VARCHAR(191) NULL,
    ADD COLUMN `type_output` VARCHAR(191) NULL,
    MODIFY `value` DOUBLE NULL;

-- AddForeignKey
ALTER TABLE `projects` ADD CONSTRAINT `projects_mD_OwnerId_fkey` FOREIGN KEY (`mD_OwnerId`) REFERENCES `md_owner`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
