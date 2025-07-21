import { Body, Controller, Post } from '@nestjs/common';
import { IncidentHistoryService } from './incident-history.service';

@Controller('incident-history')
export class IncidentHistoryController {
  constructor(
    private readonly incidentHistoryService: IncidentHistoryService,
  ) {}

  @Post('store')
  async create(@Body() data: any) {
    return await this.incidentHistoryService.create(data);
  }
}
