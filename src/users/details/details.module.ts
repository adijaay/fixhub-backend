import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { DetailsController } from './details.controller';
import { DetailsService } from './details.service';

@Module({
  controllers: [DetailsController],
  providers: [DetailsService,
    LogService,
  ],
})
export class DetailsModule { }
