import { Module } from '@nestjs/common';
import { PermissionsUsersService } from './permissions-users.service';
import { PermissionsUsersController } from './permissions-users.controller';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';

@Module({
  controllers: [PermissionsUsersController],
  providers: [PermissionsUsersService, PrismaService, LogService],
})
export class PermissionsUsersModule {}
