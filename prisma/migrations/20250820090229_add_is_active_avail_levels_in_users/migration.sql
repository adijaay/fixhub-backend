-- AlterTable
ALTER TABLE `users` ADD COLUMN `availbility` INTEGER NULL,
    ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `levels` VARCHAR(191) NULL;
