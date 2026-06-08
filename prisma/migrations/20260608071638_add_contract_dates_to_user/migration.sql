-- AlterTable
ALTER TABLE `users` ADD COLUMN `contract_from` DATETIME(3) NULL,
    ADD COLUMN `contract_to` DATETIME(3) NULL;
