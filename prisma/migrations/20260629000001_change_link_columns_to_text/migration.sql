-- AlterTable - ubah VARCHAR(191) ke TEXT untuk mendukung URL panjang (multiple URLs pipe-separated)
ALTER TABLE `tender_users` MODIFY COLUMN `cvLink` TEXT NULL;
ALTER TABLE `tender_users` MODIFY COLUMN `linkIjazah` TEXT NULL;
ALTER TABLE `tender_users` MODIFY COLUMN `linkSertifikat` TEXT NULL;
ALTER TABLE `tender_users` MODIFY COLUMN `linkSk` TEXT NULL;
