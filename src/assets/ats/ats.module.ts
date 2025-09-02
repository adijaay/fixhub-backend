import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { AtsController } from './ats.controller';
import { AtsService } from './ats.service';

@Module({
  controllers: [AtsController],
  providers: [AtsService, LogService, UploadService],
})
export class AtsModule {}
