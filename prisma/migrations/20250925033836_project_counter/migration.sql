-- CreateTable
CREATE TABLE `project_counters` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `phase` VARCHAR(191) NOT NULL,
    `type_output` VARCHAR(191) NOT NULL,
    `year` INTEGER NOT NULL,
    `counter` INTEGER NOT NULL DEFAULT 0,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `project_counters_type_output_key`(`type_output`),
    UNIQUE INDEX `project_counters_phase_type_output_year_key`(`phase`, `type_output`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
