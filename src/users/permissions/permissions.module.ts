import { Module } from '@nestjs/common';
import { PermissionsService } from './permissions.service';
import { PermissionsController } from './permissions.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [PermissionsController],
  providers: [PermissionsService, LogService],
})
export class PermissionsModule {}
