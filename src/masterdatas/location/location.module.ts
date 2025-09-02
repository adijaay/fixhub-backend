import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { LocationController } from './location.controller';
import { LocationService } from './location.service';

@Module({
  controllers: [LocationController],
  providers: [LocationService, LogService],
})

export class LocationModule { }
