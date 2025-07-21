import { Module } from '@nestjs/common';
import { DashboardsService } from 'src/dashboards/dashboards.service';
import { PrismaService } from 'src/prisma';
import { SummaryController } from './summary.controller';
import { SummaryService } from './summary.service';
import { PdfParserService } from './pdfparse.service';

@Module({
  controllers: [SummaryController],
  providers: [
    SummaryService,
    DashboardsService,
    PrismaService,
    PdfParserService,
  ],
})
export class SummaryModule {}
