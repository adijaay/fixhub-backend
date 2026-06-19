import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [UsersController],
  providers: [UsersService, LogService],
})
export class UsersModule {}
