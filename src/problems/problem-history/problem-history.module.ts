import { Module } from '@nestjs/common';
import { ProblemHistoryService } from './problem-history.service';
import { ProblemHistoryController } from './problem-history.controller';

@Module({
  controllers: [ProblemHistoryController],
  providers: [ProblemHistoryService],
})
export class ProblemHistoryModule {}
