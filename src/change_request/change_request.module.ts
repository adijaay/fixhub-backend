import { Module } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { LogService, UploadService } from 'src/utils';
import { ChangeRequestController } from './change_request.controller';
import { ChangeRequestService } from './change_request.service';

@Module({
  controllers: [ChangeRequestController],
  providers: [
    ChangeRequestService,
    UsersService,
    LogService,
    UploadService,
  ],
})
export class ChangeRequestModule { }
