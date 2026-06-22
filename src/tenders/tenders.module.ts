import { Module } from '@nestjs/common';
import { TendersService } from './tenders.service';
import { TendersController } from './tenders.controller';
import { LogService, UploadService } from 'src/utils';
import { UsersModule } from './users/users.module';

@Module({
  controllers: [TendersController],
  providers: [TendersService, UploadService,
    LogService],
  imports: [UsersModule],
})
export class TendersModule { }
