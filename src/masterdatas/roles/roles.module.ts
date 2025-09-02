import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { RolesController } from './roles.controller';
import { RolesService } from './roles.service';

@Module({
  controllers: [RolesController],
  providers: [RolesService, LogService],
})
export class RolesModule {}
