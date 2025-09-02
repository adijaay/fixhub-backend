import { Module } from '@nestjs/common';
import { ProjectRolesController } from './roles.controller';
import { ProjectRolesService } from './roles.service';

@Module({
  controllers: [ProjectRolesController],
  providers: [ProjectRolesService],
})
export class RolesModule { }
