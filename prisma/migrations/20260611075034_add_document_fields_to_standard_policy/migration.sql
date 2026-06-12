-- AlterTable
ALTER TABLE `standards_policies` ADD COLUMN `document_classification` VARCHAR(191) NULL,
    ADD COLUMN `document_number` VARCHAR(191) NULL,
    ADD COLUMN `effective_date` DATETIME(3) NULL,
    ADD COLUMN `revision` INTEGER NULL,
    ADD COLUMN `revision_date` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `crmsv2_change_requests` (
    `id` CHAR(36) NOT NULL,
    `request_number` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `type` ENUM('STANDARD', 'EMERGENCY', 'NORMAL', 'MINOR', 'MAJOR', 'SIGNIFICANT') NOT NULL DEFAULT 'STANDARD',
    `priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MEDIUM',
    `status` ENUM('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'REVIEWED', 'IN_APPROVAL', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'TESTING', 'IMPLEMENTED', 'VERIFIED', 'CLOSED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `environment` ENUM('DEVELOPMENT', 'STAGING', 'PRODUCTION', 'DR', 'UAT', 'TESTING') NOT NULL DEFAULT 'DEVELOPMENT',
    `risk_level` VARCHAR(191) NULL,
    `impact_analysis` JSON NULL,
    `rollback_plan` TEXT NULL,
    `start_datetime` DATETIME(3) NULL,
    `end_datetime` DATETIME(3) NULL,
    `deadline` DATETIME(3) NULL,
    `justification` TEXT NULL,
    `source` VARCHAR(191) NULL DEFAULT 'manual',
    `created_by_id` INTEGER NOT NULL,
    `assigned_to_id` INTEGER NULL,
    `category_id` INTEGER NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,
    `deleted_at` DATETIME(3) NULL,

    UNIQUE INDEX `crmsv2_change_requests_request_number_key`(`request_number`),
    INDEX `crmsv2_change_requests_status_idx`(`status`),
    INDEX `crmsv2_change_requests_created_by_id_idx`(`created_by_id`),
    INDEX `crmsv2_change_requests_assigned_to_id_idx`(`assigned_to_id`),
    INDEX `crmsv2_change_requests_created_at_idx`(`created_at`),
    INDEX `crmsv2_change_requests_deleted_at_idx`(`deleted_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_sub_tasks` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `text` VARCHAR(191) NOT NULL,
    `completed` BOOLEAN NOT NULL DEFAULT false,
    `sort_order` INTEGER NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `crmsv2_sub_tasks_change_request_id_idx`(`change_request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_approvals` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `approver_id` INTEGER NULL,
    `role_name` VARCHAR(191) NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'SKIPPED') NOT NULL DEFAULT 'PENDING',
    `comment` TEXT NULL,
    `approval_order` INTEGER NOT NULL DEFAULT 1,
    `approved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `crmsv2_approvals_change_request_id_idx`(`change_request_id`),
    INDEX `crmsv2_approvals_approver_id_idx`(`approver_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_documents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `documentId` INTEGER NOT NULL,
    `document_type` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `crmsv2_documents_change_request_id_idx`(`change_request_id`),
    UNIQUE INDEX `crmsv2_documents_change_request_id_documentId_key`(`change_request_id`, `documentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_comments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `userId` INTEGER NOT NULL,
    `content` TEXT NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    INDEX `crmsv2_comments_change_request_id_idx`(`change_request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_histories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `userId` INTEGER NULL,
    `from_status` ENUM('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'REVIEWED', 'IN_APPROVAL', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'TESTING', 'IMPLEMENTED', 'VERIFIED', 'CLOSED', 'CANCELLED') NULL,
    `to_status` ENUM('DRAFT', 'SUBMITTED', 'IN_REVIEW', 'REVIEWED', 'IN_APPROVAL', 'APPROVED', 'REJECTED', 'IN_PROGRESS', 'TESTING', 'IMPLEMENTED', 'VERIFIED', 'CLOSED', 'CANCELLED') NULL,
    `action` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `metadata` JSON NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `crmsv2_histories_change_request_id_idx`(`change_request_id`),
    INDEX `crmsv2_histories_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_categories` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `color` VARCHAR(191) NULL DEFAULT '#3B82F6',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `crmsv2_categories_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `crmsv2_notifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `change_request_id` VARCHAR(191) NOT NULL,
    `userId` INTEGER NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `channel` VARCHAR(191) NOT NULL DEFAULT 'email',
    `title` VARCHAR(191) NOT NULL,
    `body` TEXT NULL,
    `is_read` BOOLEAN NOT NULL DEFAULT false,
    `sent_at` DATETIME(3) NULL DEFAULT CURRENT_TIMESTAMP(3),
    `read_at` DATETIME(3) NULL,

    INDEX `crmsv2_notifications_change_request_id_idx`(`change_request_id`),
    INDEX `crmsv2_notifications_userId_is_read_idx`(`userId`, `is_read`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `crmsv2_change_requests` ADD CONSTRAINT `crmsv2_change_requests_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_change_requests` ADD CONSTRAINT `crmsv2_change_requests_assigned_to_id_fkey` FOREIGN KEY (`assigned_to_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_change_requests` ADD CONSTRAINT `crmsv2_change_requests_category_id_fkey` FOREIGN KEY (`category_id`) REFERENCES `crmsv2_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_sub_tasks` ADD CONSTRAINT `crmsv2_sub_tasks_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_approvals` ADD CONSTRAINT `crmsv2_approvals_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_approvals` ADD CONSTRAINT `crmsv2_approvals_approver_id_fkey` FOREIGN KEY (`approver_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_documents` ADD CONSTRAINT `crmsv2_documents_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_documents` ADD CONSTRAINT `crmsv2_documents_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_comments` ADD CONSTRAINT `crmsv2_comments_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_comments` ADD CONSTRAINT `crmsv2_comments_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_histories` ADD CONSTRAINT `crmsv2_histories_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_histories` ADD CONSTRAINT `crmsv2_histories_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_notifications` ADD CONSTRAINT `crmsv2_notifications_change_request_id_fkey` FOREIGN KEY (`change_request_id`) REFERENCES `crmsv2_change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crmsv2_notifications` ADD CONSTRAINT `crmsv2_notifications_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
