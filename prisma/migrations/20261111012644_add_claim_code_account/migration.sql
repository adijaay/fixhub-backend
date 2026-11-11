-- AlterTable
ALTER TABLE `users` ADD COLUMN `claimCode` VARCHAR(191) NULL,
    ADD COLUMN `claim_code_expires_at` DATETIME(3) NULL;
