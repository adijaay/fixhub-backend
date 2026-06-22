import { Module } from '@nestjs/common';
import { SummaryModule } from 'src/ai/summary.module';
import { SopAssistantController } from './sop-assistant.controller';
import { SopAssistantService } from './sop-assistant.service';

@Module({
  controllers: [SopAssistantController],
  providers: [SopAssistantService],
  imports: [SummaryModule],
})
export class SopAssistantModule {}
