-- CreateTable
CREATE TABLE `crms_docs_related` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `changeRequestId` CHAR(36) NOT NULL,
    `documentId` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `crms_docs_related` ADD CONSTRAINT `crms_docs_related_changeRequestId_fkey` FOREIGN KEY (`changeRequestId`) REFERENCES `change_requests`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `crms_docs_related` ADD CONSTRAINT `crms_docs_related_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
