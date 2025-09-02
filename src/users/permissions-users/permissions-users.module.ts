import { Module } from '@nestjs/common';
import { PermissionsUsersService } from './permissions-users.service';
import { PermissionsUsersController } from './permissions-users.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [PermissionsUsersController],
  providers: [PermissionsUsersService, LogService],
})
export class PermissionsUsersModule {}
