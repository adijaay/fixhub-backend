/*
  Warnings:

  - You are about to drop the column `availbility` on the `users` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `users` DROP COLUMN `availbility`,
    ADD COLUMN `availability` INTEGER NULL;
