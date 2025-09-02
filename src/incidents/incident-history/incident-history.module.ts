import { Module } from '@nestjs/common';
import { IncidentHistoryController } from './incident-history.controller';
import { IncidentHistoryService } from './incident-history.service';

@Module({
  controllers: [IncidentHistoryController],
  providers: [IncidentHistoryService],
})
export class IncidentHistoryModule {}
