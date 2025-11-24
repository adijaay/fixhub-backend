-- CreateTable
CREATE TABLE `document_generated` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `document_type` VARCHAR(191) NULL,
    `document_number` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `title` VARCHAR(191) NULL,
    `doc_created_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    UNIQUE INDEX `document_generated_document_number_key`(`document_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_docs_related` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `doced_id` INTEGER NOT NULL,
    `documents_id` INTEGER NOT NULL,

    UNIQUE INDEX `document_docs_related_doced_id_documents_id_key`(`doced_id`, `documents_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `document_docs_related` ADD CONSTRAINT `document_docs_related_doced_id_fkey` FOREIGN KEY (`doced_id`) REFERENCES `document_generated`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `document_docs_related` ADD CONSTRAINT `document_docs_related_documents_id_fkey` FOREIGN KEY (`documents_id`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
