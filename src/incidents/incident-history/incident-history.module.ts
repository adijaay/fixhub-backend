import { Module } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { IncidentHistoryController } from './incident-history.controller';
import { IncidentHistoryService } from './incident-history.service';

@Module({
  controllers: [IncidentHistoryController],
  providers: [IncidentHistoryService, PrismaService],
})
export class IncidentHistoryModule {}
