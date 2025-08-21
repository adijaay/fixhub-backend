import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { LogService } from 'src/utils';
import { UsersController } from './projectusers.controller';
import { UsersProjectService } from './projectusers.service';

@Module({
  controllers: [UsersController],
  providers: [UsersProjectService, LogService, PrismaService],
})
export class UsersModule { }
