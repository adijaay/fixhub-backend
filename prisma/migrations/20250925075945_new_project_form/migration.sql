-- AlterTable
ALTER TABLE `projects` ADD COLUMN `po_pks_date` DATETIME(3) NULL,
    ADD COLUMN `po_pks_number` VARCHAR(191) NULL;
