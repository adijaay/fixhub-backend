import { Module } from '@nestjs/common';
import { TendersService } from './tenders.service';
import { TendersController } from './tenders.controller';
import { LogService, UploadService } from 'src/utils';

@Module({
  controllers: [TendersController],
  providers: [TendersService, UploadService,
    LogService],
})
export class TendersModule { }
