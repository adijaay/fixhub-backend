import { Module } from '@nestjs/common';
import { DashboardsService } from 'src/dashboards/dashboards.service';
import { SummaryController } from './summary.controller';
import { SummaryService } from './summary.service';
import { PdfParserService } from './pdfparse.service';

@Module({
  controllers: [SummaryController],
  providers: [
    SummaryService,
    DashboardsService,
    PdfParserService,
  ],
  exports: [SummaryService, PdfParserService],
})
export class SummaryModule {}
