/*
  Warnings:

  - You are about to drop the column `category_id` on the `crmsv2_change_requests` table. All the data in the column will be lost.

*/
-- DropForeignKey
ALTER TABLE `crmsv2_change_requests` DROP FOREIGN KEY `crmsv2_change_requests_category_id_fkey`;

-- AlterTable
ALTER TABLE `crmsv2_change_requests` DROP COLUMN `category_id`;
