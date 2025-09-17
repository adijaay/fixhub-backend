/*
  Warnings:

  - You are about to alter the column `availability` on the `users` table. The data in that column could be lost. The data in that column will be cast from `Int` to `Double`.

*/
-- AlterTable
ALTER TABLE `users` MODIFY `availability` DOUBLE NULL DEFAULT 0;
