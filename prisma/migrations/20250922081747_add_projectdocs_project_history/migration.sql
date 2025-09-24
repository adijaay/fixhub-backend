/*
  Warnings:

  - You are about to drop the `project_assets` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[announcement_id,document_id]` on the table `announcement_docs_related` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[atsId,docId]` on the table `ats_docs_related` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[changeRequestId,documentId]` on the table `crms_docs_related` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[documentsId,knowledgeBaseId]` on the table `knowledge_docs_related` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[project_number]` on the table `projects` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[documentsId,standardsPoliciesId]` on the table `standards_policies_docs_related` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE `project_assets` DROP FOREIGN KEY `project_assets_assetId_fkey`;

-- DropForeignKey
ALTER TABLE `project_assets` DROP FOREIGN KEY `project_assets_projectId_fkey`;

-- AlterTable
ALTER TABLE `projects` ADD COLUMN `project_number` VARCHAR(191) NULL,
    ADD COLUMN `status` VARCHAR(191) NULL;

-- DropTable
DROP TABLE `project_assets`;

-- CreateTable
CREATE TABLE `project_docs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `projectId` INTEGER NOT NULL,
    `documentId` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `project_docs_projectId_documentId_key`(`projectId`, `documentId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `project_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `projectId` INTEGER NOT NULL,
    `value` JSON NULL,
    `phase` VARCHAR(191) NULL,
    `status` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `announcement_docs_related_announcement_id_document_id_key` ON `announcement_docs_related`(`announcement_id`, `document_id`);

-- CreateIndex
CREATE UNIQUE INDEX `ats_docs_related_atsId_docId_key` ON `ats_docs_related`(`atsId`, `docId`);

-- CreateIndex
CREATE UNIQUE INDEX `crms_docs_related_changeRequestId_documentId_key` ON `crms_docs_related`(`changeRequestId`, `documentId`);

-- CreateIndex
CREATE UNIQUE INDEX `knowledge_docs_related_documentsId_knowledgeBaseId_key` ON `knowledge_docs_related`(`documentsId`, `knowledgeBaseId`);

-- CreateIndex
CREATE UNIQUE INDEX `projects_project_number_key` ON `projects`(`project_number`);

-- CreateIndex
CREATE UNIQUE INDEX `standards_policies_docs_related_documentsId_standardsPolicie_key` ON `standards_policies_docs_related`(`documentsId`, `standardsPoliciesId`);

-- AddForeignKey
ALTER TABLE `project_docs` ADD CONSTRAINT `project_docs_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_docs` ADD CONSTRAINT `project_docs_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `documents`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `project_history` ADD CONSTRAINT `project_history_projectId_fkey` FOREIGN KEY (`projectId`) REFERENCES `projects`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
