-- CreateTable
CREATE TABLE `document_extractions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `documentsId` INTEGER NOT NULL,
    `extracted_text` LONGTEXT NULL,
    `extracted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `document_extractions_documentsId_key`(`documentsId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `document_extractions` ADD CONSTRAINT `document_extractions_documentsId_fkey` FOREIGN KEY (`documentsId`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
