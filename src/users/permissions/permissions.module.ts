import { Module } from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { PermissionsController } from './permissions.controller';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Module({
  controllers: [PermissionsController],
  providers: [PermissionsService, PrismaService, LogService],
})
export class PermissionsModule {}
