import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { LogService, UploadService } from 'src/utils';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  controllers: [ProjectsController],
  providers: [
    ProjectsService,
    PrismaService,
    UsersService,
    LogService,
    UploadService,
  ],
})
export class ProjectsModule {}
