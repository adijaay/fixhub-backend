-- AlterTable
ALTER TABLE `users` ADD COLUMN `failedAttempts` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `lastFailedLogin` DATETIME(3) NULL,
    ADD COLUMN `lockedUntil` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `login_attempts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `ip` VARCHAR(45) NULL,
    `email` VARCHAR(255) NULL,
    `userId` INTEGER NULL,
    `deviceId` VARCHAR(500) NULL,
    `attemptedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `success` BOOLEAN NOT NULL DEFAULT false,
    `errorMessage` TEXT NULL,
    `userAgent` TEXT NULL,

    INDEX `idx_ip_time`(`ip`, `attemptedAt`),
    INDEX `idx_email_time`(`email`, `attemptedAt`),
    INDEX `idx_device_time`(`deviceId`, `attemptedAt`),
    INDEX `idx_user_time`(`userId`, `attemptedAt`),
    INDEX `idx_success_time`(`success`, `attemptedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `login_attempts` ADD CONSTRAINT `login_attempts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
