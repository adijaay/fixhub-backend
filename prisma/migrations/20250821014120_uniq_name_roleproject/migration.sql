/*
  Warnings:

  - A unique constraint covering the columns `[name]` on the table `role_project` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX `role_project_name_key` ON `role_project`(`name`);
