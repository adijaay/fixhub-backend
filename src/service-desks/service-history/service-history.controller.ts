import { Controller } from '@nestjs/common';
import { ServiceHistoryService } from './service-history.service';

@Controller('service-desks/service-history')
export class ServiceHistoryController {
  constructor(private readonly serviceHistoryService: ServiceHistoryService) {}
}
