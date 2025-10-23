import { Module } from '@nestjs/common';
import { WeightsController } from './weights.controller';
import { WeightService } from './weights.service';

@Module({
  controllers: [WeightsController],
  providers: [WeightService],
})
export class WeightsModule {}
