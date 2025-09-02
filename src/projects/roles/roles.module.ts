import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { ProjectRolesController } from './roles.controller';
import { ProjectRolesService } from './roles.service';

@Module({
  controllers: [ProjectRolesController],
  providers: [ProjectRolesService, PrismaService],
})
export class RolesModule { }
