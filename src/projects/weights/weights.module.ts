import { Module } from '@nestjs/common';
import { LogService } from 'src/utils';
import { WeightsController } from './weights.controller';
import { WeightService } from './weights.service';

@Module({
  controllers: [WeightsController],
  providers: [WeightService, LogService],
})
export class WeightsModule {}
