import { Module } from '@nestjs/common';
import { LogService, UploadService } from 'src/utils';
import { DetailsController } from './details.controller';
import { DetailsService } from './details.service';

@Module({
  controllers: [DetailsController],
  providers: [DetailsService, LogService, UploadService,
  ],
})
export class DetailsModule { }
