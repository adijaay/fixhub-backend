import { Module } from '@nestjs/common';
import { BoosterService } from './booster.service';
import { BoosterController } from './booster.controller';
import { LogService, UploadService } from 'src/utils';

@Module({
  controllers: [BoosterController],
  providers: [BoosterService, LogService, UploadService],
})
export class BoosterModule {}
