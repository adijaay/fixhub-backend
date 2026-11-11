-- AlterTable
ALTER TABLE `crmsv2_change_requests` ADD COLUMN `cancellation_reason` TEXT NULL,
    ADD COLUMN `cancellation_requested_at` DATETIME(3) NULL,
    ADD COLUMN `cancellation_requested_by` INTEGER NULL;

-- AddForeignKey
ALTER TABLE `crmsv2_change_requests` ADD CONSTRAINT `crmsv2_change_requests_cancellation_requested_by_fkey` FOREIGN KEY (`cancellation_requested_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
