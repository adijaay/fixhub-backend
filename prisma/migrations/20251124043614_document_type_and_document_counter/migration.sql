-- CreateTable
CREATE TABLE `document_types` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NULL,

    UNIQUE INDEX `document_types_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `document_counters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `document_type_code` VARCHAR(191) NULL,
    `year` INTEGER NULL,
    `last_sequence_number` INTEGER NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `document_counters` ADD CONSTRAINT `document_counters_document_type_code_fkey` FOREIGN KEY (`document_type_code`) REFERENCES `document_types`(`code`) ON DELETE SET NULL ON UPDATE CASCADE;
