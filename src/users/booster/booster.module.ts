import { Module } from '@nestjs/common';
import { BoosterService } from './booster.service';
import { BoosterController } from './booster.controller';
import { LogService } from 'src/utils';

@Module({
  controllers: [BoosterController],
  providers: [BoosterService, LogService],
})
export class BoosterModule {}
