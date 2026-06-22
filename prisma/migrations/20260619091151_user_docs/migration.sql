-- CreateTable
CREATE TABLE `tender_users_docs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tenderUserId` INTEGER NOT NULL,
    `documentId` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `tender_users_docs_tenderUserId_documentId_key`(`tenderUserId`, `documentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `tender_users_docs` ADD CONSTRAINT `tender_users_docs_tenderUserId_fkey` FOREIGN KEY (`tenderUserId`) REFERENCES `tender_users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tender_users_docs` ADD CONSTRAINT `tender_users_docs_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
