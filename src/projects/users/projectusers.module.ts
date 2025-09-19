import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { UsersController } from './projectusers.controller';
import { UsersProjectService } from './projectusers.service';

@Module({
  controllers: [UsersController],
  providers: [UsersProjectService, LogService],
  exports: [UsersProjectService],
})
export class UsersModule { }
