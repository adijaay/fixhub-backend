import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { ManufacturerController } from './manufacturer.controller';
import { ManufacturerService } from './manufacturer.service';

@Module({
  controllers: [ManufacturerController],
  providers: [ManufacturerService, LogService],
})

export class ManufacturerModule { }
