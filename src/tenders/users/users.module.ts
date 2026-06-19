import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { LogService } from 'src/utils';
import { UsersProjectService } from 'src/projects/users/projectusers.service';

@Module({
  controllers: [UsersController],
  providers: [UsersService, LogService],
  // exports: [UsersProjectService],
})
export class UsersModule { }
