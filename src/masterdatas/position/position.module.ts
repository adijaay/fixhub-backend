import { Module } from '@nestjs/common';
import { PositionService } from './position.service';
import { PositionController } from './position.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [PositionController],
  providers: [PositionService, LogService],
})

export class PositionModule { }
