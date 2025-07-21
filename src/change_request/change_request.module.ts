import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma';
import { UsersService } from 'src/users/users.service';
import { LogService, UploadService } from 'src/utils';
import { ChangeRequestController } from './change_request.controller';
import { ChangeRequestService } from './change_request.service';

@Module({
  controllers: [ChangeRequestController],
  providers: [
    ChangeRequestService,
    UsersService,
    PrismaService,
    LogService,
    UploadService,
  ],
})
export class ChangeRequestModule {}
